import os
import io
import sys
import json
import shutil
import tempfile
import asyncio
import zipfile
from pathlib import Path
from fastapi import (
    FastAPI,
    BackgroundTasks,
    WebSocket,
    WebSocketDisconnect,
    UploadFile,
    File,
    HTTPException,
)
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response

from backend.ws_manager import manager
from backend import pack_manager

app = FastAPI(title="RenderRef Backend API", version="0.1.0")

# 跨域设置，支持 Vite 前端服务调用
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

packs_path = pack_manager.get_packs_dir()
# 挂载静态资源，便于前端直接通过 /packs/<pack_id>/images/xxx.png 读取
app.mount("/packs", StaticFiles(directory=str(packs_path)), name="packs")

active_tasks = {}


async def run_blender_render(pack_id: str):
    pack_dir = packs_path / pack_id
    config_file = pack_dir / "pack.json"
    if not config_file.exists():
        await manager.broadcast(
            {
                "task_id": pack_id,
                "status": "ERROR",
                "message": f"Config not found for pack {pack_id}",
            }
        )
        active_tasks.pop(pack_id, None)
        return

    renderer_script = (
        Path(__file__).resolve().parent.parent / "renderer" / "render_worker.py"
    )

    cmd = [
        "blender",
        "--background",
        "--python",
        str(renderer_script),
        "--",
        "--config",
        str(config_file),
    ]

    await manager.broadcast(
        {
            "task_id": pack_id,
            "status": "STARTING",
            "current": 0,
            "total": 0,
            "percentage": 0.0,
        }
    )

    print(f"[INFO] 启动 Blender 渲染任务: pack_id={pack_id}")
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
        )

        LOG_PREFIX = "RENDERREF_LOG:"
        output_logs = []
        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            line_str = line.decode("utf-8", errors="replace").strip()
            if not line_str:
                continue

            if LOG_PREFIX in line_str:
                raw_json = line_str.split(LOG_PREFIX, 1)[1]
                try:
                    data = json.loads(raw_json)
                    if data.get("type") == "PROGRESS":
                        curr = data.get("current", 0)
                        tot = data.get("total", 1)
                        await manager.broadcast(
                            {
                                "task_id": pack_id,
                                "status": "RENDERING",
                                "current": curr,
                                "total": tot,
                                "current_file": data.get("file", ""),
                                "percentage": round((curr / tot) * 100, 1),
                            }
                        )
                    elif data.get("type") == "FINISHED":
                        await manager.broadcast(
                            {
                                "task_id": pack_id,
                                "status": "COMPLETED",
                                "current": data.get("total"),
                                "total": data.get("total"),
                                "percentage": 100.0,
                            }
                        )
                except json.JSONDecodeError:
                    pass
            else:
                print(f"[Blender:{pack_id}] {line_str}")
                output_logs.append(line_str)
                if len(output_logs) > 50:
                    output_logs.pop(0)

        await proc.wait()
        if proc.returncode != 0:
            err_details = "\n".join(output_logs[-10:]) if output_logs else "无控制台日志"
            err_msg = f"Blender 渲染进程异常退出 (退出码 {proc.returncode}):\n{err_details}"
            print(f"[ERROR] {err_msg}")
            await manager.broadcast(
                {
                    "task_id": pack_id,
                    "status": "FAILED",
                    "message": err_msg,
                }
            )
        else:
            await manager.broadcast(
                {"task_id": pack_id, "status": "FINISHED", "percentage": 100.0}
            )
    except Exception as e:
        print(f"[ERROR] 渲染任务触发异常: {e}")
        await manager.broadcast(
            {"task_id": pack_id, "status": "ERROR", "message": str(e)}
        )
    finally:
        active_tasks.pop(pack_id, None)


@app.get("/api/packs")
async def get_packs():
    return pack_manager.list_packs()


@app.post("/api/packs/{pack_id}/generate")
async def generate_pack(pack_id: str, background_tasks: BackgroundTasks):
    if pack_id in active_tasks:
        raise HTTPException(
            status_code=400, detail="Rendering already in progress for this pack"
        )
    pack = pack_manager.get_pack(pack_id)
    if not pack:
        raise HTTPException(status_code=404, detail="Pack not found")

    active_tasks[pack_id] = True
    background_tasks.add_task(run_blender_render, pack_id)
    return {"status": "started", "pack_id": pack_id}


@app.post("/api/packs/import")
async def import_pack(file: UploadFile = File(...)):
    temp_path = packs_path / file.filename
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        res = pack_manager.import_pack_file(temp_path)
        return {"status": "ok", "data": res}
    finally:
        if temp_path.exists():
            temp_path.unlink()


@app.delete("/api/packs/{pack_id}")
async def delete_pack_endpoint(pack_id: str):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="该图包正在渲染中，无法删除")
    success = pack_manager.delete_pack(pack_id)
    if not success:
        raise HTTPException(status_code=404, detail="未找到要删除的图包")
    return {"status": "ok"}


@app.delete("/api/packs/{pack_id}/rendered")
async def delete_pack_rendered_endpoint(pack_id: str):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="该图包正在渲染中，无法清空图片")
    success = pack_manager.clear_pack_rendered(pack_id)
    return {"status": "ok", "cleared": success}


@app.post("/api/packs")
async def create_pack_endpoint(data: dict):
    try:
        res = pack_manager.create_pack(data)
        return {"status": "ok", "data": res}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/packs/{pack_id}")
async def update_pack_endpoint(pack_id: str, data: dict, clear_rendered: bool = False):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="该图包正在渲染中，无法修改配置")
    try:
        res = pack_manager.update_pack(pack_id, data, clear_rendered=clear_rendered)
        return {"status": "ok", "data": res}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/packs/{pack_id}/export")
async def export_pack(
    pack_id: str, mode: str = "config", background_tasks: BackgroundTasks = None
):
    pack_dir = packs_path / pack_id
    if not pack_dir.exists():
        raise HTTPException(status_code=404, detail="Pack not found")

    if mode == "config":
        config_file = pack_dir / "pack.json"
        if not config_file.exists():
            raise HTTPException(status_code=404, detail="Config not found")
        return FileResponse(
            path=config_file,
            filename=f"{pack_id}.rrpack.json",
            media_type="application/json",
        )
    elif mode == "full":
        temp_zip = tempfile.NamedTemporaryFile(delete=False, suffix=".zip")
        temp_zip.close()

        with zipfile.ZipFile(temp_zip.name, "w", zipfile.ZIP_DEFLATED) as zip_file:
            for root, _, files in os.walk(pack_dir):
                for file in files:
                    file_path = Path(root) / file
                    arcname = file_path.relative_to(packs_path)
                    zip_file.write(file_path, arcname)

        if background_tasks:
            background_tasks.add_task(os.unlink, temp_zip.name)

        return FileResponse(
            path=temp_zip.name,
            filename=f"{pack_id}.rrpack",
            media_type="application/zip",
        )
    else:
        raise HTTPException(
            status_code=400, detail="Invalid export mode. Use 'config' or 'full'."
        )


@app.websocket("/api/ws/progress")
async def websocket_progress(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)

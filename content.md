好的！我们将构建后端 FastAPI 守护进程，涵盖：
1. **`backend/ws_manager.py`**：WebSocket 连接管理与广播工具。
2. **`backend/pack_manager.py`**：图包检索、数据合并、解压与导出工具。
3. **`backend/main.py`**：FastAPI REST API 路由、静态文件挂载、Blender 无头子进程调度与 WebSocket 进度推送。
4. **`requirements.txt`**：后端 Python 依赖声明。

## [WIP] feat: 实现后端 FastAPI 服务与 WebSocket 协同机制

### 用户需求

按照 RenderRef v0.1 白皮书第 4 节规范，构建基于 FastAPI 的后端守护进程，实现 REST API 路由（图包检索、导入导出、触发渲染）、静态图包读取、及通过 WebSocket 实时推送 Blender 渲染进度的功能。

### 评论

后端是前端与 Blender 无头子进程之间的桥梁。通过异步子进程 (`asyncio.create_subprocess_exec`) 捕获 `render_worker.py` 的 `stdout` 并及时解析 JSON 进度广播到 WebSocket，保证了系统高响应性与零阻塞特性。

### 目标

1. 实现 `backend/ws_manager.py`：管理 WebSocket 客户端连接与广播。
2. 实现 `backend/pack_manager.py`：负责扫描 `/packs` 目录下的图包元数据（包含 `is_rendered` 和 `image_count` 衍生状态），并支持配置文件与 Zip 图包的导入导出。
3. 实现 `backend/main.py`：
   - 挂载 `/packs` 静态文件路径，允许前端直接加载图片。
   - `GET /api/packs` 列出图包。
   - `POST /api/packs/generate` 启动异步后台渲染任务。
   - `POST /api/packs/import` & `GET /api/packs/:id/export` 导入导出。
   - `WS /api/ws/progress` 提供 WebSocket 进度推送。
4. 提供 `requirements.txt` 配置后端依赖。

### 基本原理

利用 FastAPI 的 `BackgroundTasks` 或 `asyncio` 协程异步调用 Blender 命令，逐行读取子进程标准输出流。匹配到渲染进度 JSON 时，即刻通过 `ws_manager` 广播给前端，做到高并发且不阻塞 HTTP 响应。

### 标签

#intent/build #flow/ready #priority/high #comp/runtime #concept/executor #concept/sync #scope/api #ai/instruct #task/domain/backend #task/object/fastapi-server #task/action/implementation #task/state/continue #task/status/active

---

### Script

#### Acts 1: 声明后端 Python 依赖项

~~~~~act
write_file
requirements.txt
~~~~~
~~~~~text
fastapi>=0.100.0
uvicorn[standard]>=0.22.0
python-multipart>=0.0.6
websockets>=11.0
~~~~~

#### Acts 2: 实现 WebSocket 连接管理器 (`backend/ws_manager.py`)

~~~~~act
write_file
backend/ws_manager.py
~~~~~
~~~~~python
from typing import List
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)

manager = ConnectionManager()
~~~~~

#### Acts 3: 实现图包管理器 (`backend/pack_manager.py`)

用于图包目录扫描、计算渲染状态及导入导出逻辑。

~~~~~act
write_file
backend/pack_manager.py
~~~~~
~~~~~python
import json
import shutil
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional

PACKS_DIR = Path(__file__).resolve().parent.parent / "packs"

def get_packs_dir() -> Path:
    PACKS_DIR.mkdir(parents=True, exist_ok=True)
    return PACKS_DIR

def list_packs() -> List[Dict[str, Any]]:
    packs_dir = get_packs_dir()
    result = []
    if not packs_dir.exists():
        return result

    for item in packs_dir.iterdir():
        if item.is_dir():
            pack_json_path = item / "pack.json"
            if pack_json_path.exists():
                try:
                    with open(pack_json_path, "r", encoding="utf-8") as f:
                        data = json.load(f)
                    
                    images_dir = item / "images"
                    data_json = images_dir / "data.json"
                    
                    is_rendered = data_json.exists()
                    image_count = 0
                    if is_rendered:
                        try:
                            with open(data_json, "r", encoding="utf-8") as df:
                                images_data = json.load(df)
                                image_count = len(images_data)
                        except Exception:
                            is_rendered = False

                    data["is_rendered"] = is_rendered
                    data["image_count"] = image_count
                    result.append(data)
                except Exception:
                    pass
    return result

def get_pack(pack_id: str) -> Optional[Dict[str, Any]]:
    packs = list_packs()
    for p in packs:
        if p.get("id") == pack_id:
            return p
    return None

def import_pack_file(file_path: Path) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    if file_path.suffix == ".json":
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        pack_id = data.get("id")
        if not pack_id:
            raise ValueError("Invalid pack.json: missing 'id'")
        target_dir = packs_dir / pack_id
        target_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy(file_path, target_dir / "pack.json")
        return data
    elif file_path.suffix in [".zip", ".rrpack"]:
        with zipfile.ZipFile(file_path, 'r') as zip_ref:
            zip_ref.extractall(packs_dir)
        return {"status": "success"}
    else:
        raise ValueError("Unsupported format")
~~~~~

#### Acts 4: 实现 FastAPI 主服务器与子进程调度 (`backend/main.py`)

~~~~~act
write_file
backend/main.py
~~~~~
~~~~~python
import os
import io
import sys
import json
import asyncio
import zipfile
from pathlib import Path
from fastapi import FastAPI, BackgroundTasks, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException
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
        await manager.broadcast({
            "task_id": pack_id,
            "status": "ERROR",
            "message": f"Config not found for pack {pack_id}"
        })
        active_tasks.pop(pack_id, None)
        return

    renderer_script = Path(__file__).resolve().parent.parent / "renderer" / "render_worker.py"
    
    cmd = [
        "blender",
        "--background",
        "--python", str(renderer_script),
        "--",
        "--config", str(config_file)
    ]

    await manager.broadcast({
        "task_id": pack_id,
        "status": "STARTING",
        "current": 0,
        "total": 0,
        "percentage": 0.0
    })

    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT
        )

        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            line_str = line.decode("utf-8", errors="replace").strip()
            if line_str.startswith("{") and line_str.endswith("}"):
                try:
                    data = json.loads(line_str)
                    if data.get("type") == "PROGRESS":
                        curr = data.get("current", 0)
                        tot = data.get("total", 1)
                        await manager.broadcast({
                            "task_id": pack_id,
                            "status": "RENDERING",
                            "current": curr,
                            "total": tot,
                            "current_file": data.get("file", ""),
                            "percentage": round((curr / tot) * 100, 1)
                        })
                    elif data.get("type") == "FINISHED":
                        await manager.broadcast({
                            "task_id": pack_id,
                            "status": "COMPLETED",
                            "current": data.get("total"),
                            "total": data.get("total"),
                            "percentage": 100.0
                        })
                except json.JSONDecodeError:
                    pass

        await proc.wait()
        if proc.returncode != 0:
            await manager.broadcast({
                "task_id": pack_id,
                "status": "FAILED",
                "message": f"Blender exited with code {proc.returncode}"
            })
        else:
            await manager.broadcast({
                "task_id": pack_id,
                "status": "FINISHED",
                "percentage": 100.0
            })
    except Exception as e:
        await manager.broadcast({
            "task_id": pack_id,
            "status": "ERROR",
            "message": str(e)
        })
    finally:
        active_tasks.pop(pack_id, None)

@app.get("/api/packs")
async def get_packs():
    return pack_manager.list_packs()

@app.post("/api/packs/{pack_id}/generate")
async def generate_pack(pack_id: str, background_tasks: BackgroundTasks):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="Rendering already in progress for this pack")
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

@app.get("/api/packs/{pack_id}/export")
async def export_pack(pack_id: str, mode: str = "config"):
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
            media_type="application/json"
        )
    elif mode == "full":
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
            for root, _, files in os.walk(pack_dir):
                for file in files:
                    file_path = Path(root) / file
                    arcname = file_path.relative_to(packs_path)
                    zip_file.write(file_path, arcname)
        zip_buffer.seek(0)
        return Response(
            content=zip_buffer.getvalue(),
            media_type="application/zip",
            headers={"Content-Disposition": f"attachment; filename={pack_id}.rrpack"}
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid export mode. Use 'config' or 'full'.")

@app.websocket("/api/ws/progress")
async def websocket_progress(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
~~~~~

### 下一步建议

后端 FastAPI 服务已完全实现。你可以启动后端进行验证：
```bash
uvicorn backend.main:app --reload --port 8000
```

接下来，建议进入**阶段三（前端 Hub 与 Line of Action 风格速写练习界面实现）**：
- 实现 `frontend/src/api.js`（封装 API 请求与 WebSocket 连接）。
- 实现暗黑模式样式 `frontend/src/style.css`。
- 实现 3 个页面视图：图包大厅 (Pack Hub)、练习设置 (Session Config)、速写练习视图 (Practice Session，含全套快捷键响应)。

我们将开始对 RenderRef 项目进行系统性重构与缺陷修复。本次行动将解决核心崩溃 Bug、路径安全隐患、内存占用问题以及前端定时器卡死等关键缺陷。

## [WIP] refactor: 修复系统致命缺陷与高危安全隐患并进行架构重构

### 用户需求
对项目进行核心重构，修复以下关键问题：
1. 后端 `main.py` 缺失 `shutil` 导致的导入失败。
2. 解压图包时可能存在的路径穿越与 Zip Slip 高危安全漏洞。
3. 导出完整图包时在内存中构造 ZIP 导致的潜在 OOM 崩溃。
4. Blender 标准输出解析的不稳定性。
5. 前端练习模式下倒计时结束后定时器停止自动播放的 Bug。
6. 前端 WebSocket 缺失自动重连机制。

### 评论
这些修复和重构对于系统的稳定运行、安全防护以及用户体验至关重要。消除了系统崩溃风险与高危漏洞，同时确保前端流畅的练习与实时进度展示。

### 目标
1. 补全 `backend/main.py` 的导入，并重构文件导出逻辑，改为使用磁盘临时文件结合 `FileResponse` 交付。
2. 在 `backend/pack_manager.py` 中增加 `pack_id` 格式安全校验及 Zip 解压路径边界检查。
3. 给 `renderer/render_worker.py` 的 JSON 进度日志增加特定前缀 `RENDERREF_LOG:`，并在 `backend/main.py` 中进行精准解析。
4. 修复 `frontend/src/views/practice.js` 中 `tick` 循环的生命周期调度，保证练习轮播流畅运行。
5. 增强 `frontend/src/api.js` 中 WebSocket 的自动重连能力。

### 基本原理
- 内存与性能：利用 `tempfile.NamedTemporaryFile` + FastAPI 的 `BackgroundTasks` 在导出完成后延迟清理，避免在 RAM 中频繁申请大块 BytesBuffer，提升大图包导出时的可靠性。
- 安全防护：利用 Path resolve 比较前缀防止 Zip Slip 攻击；限制 `pack_id` 仅允许字母、数字和下划线/中划线。
- 稳健性：通过专属日志标识隔离 Blender 原生日志与渲染进度 JSON 数据；确保 `requestAnimationFrame` 在切换图片后不中断注册；为 WebSocket 链接增加断线重连保障。

### 标签
#intent/refine #flow/ready #priority/high #comp/runtime #concept/executor #scope/core #scope/ux #ai/instruct #task/domain/core #task/object/system-refactor #task/action/refactor #task/state/begin

---

### Script

#### Acts 1: 修复后端 `main.py` 导入与导出逻辑，引入安全日志解析

~~~~~act
patch_file
backend/main.py
~~~~~
~~~~~python.old
import os
import io
import sys
import json
import asyncio
import zipfile
from pathlib import Path
from fastapi import FastAPI, BackgroundTasks, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException
~~~~~
~~~~~python.new
import os
import io
import sys
import json
import shutil
import tempfile
import asyncio
import zipfile
from pathlib import Path
from fastapi import FastAPI, BackgroundTasks, WebSocket, WebSocketDisconnect, UploadFile, File, HTTPException
~~~~~

~~~~~act
patch_file
backend/main.py
~~~~~
~~~~~python.old
        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            line_str = line.decode("utf-8", errors="replace").strip()
            if line_str.startswith("{") and line_str.endswith("}"):
                try:
                    data = json.loads(line_str)
~~~~~
~~~~~python.new
        LOG_PREFIX = "RENDERREF_LOG:"
        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            line_str = line.decode("utf-8", errors="replace").strip()
            if LOG_PREFIX in line_str:
                raw_json = line_str.split(LOG_PREFIX, 1)[1]
                try:
                    data = json.loads(raw_json)
~~~~~

~~~~~act
patch_file
backend/main.py
~~~~~
~~~~~python.old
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
~~~~~
~~~~~python.new
@app.get("/api/packs/{pack_id}/export")
async def export_pack(pack_id: str, mode: str = "config", background_tasks: BackgroundTasks = None):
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
            media_type="application/zip"
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid export mode. Use 'config' or 'full'.")
~~~~~

#### Acts 2: 强化 `pack_manager.py` 安全校验与解压安全防范

~~~~~act
patch_file
backend/pack_manager.py
~~~~~
~~~~~python.old
import json
import shutil
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional
~~~~~
~~~~~python.new
import re
import json
import shutil
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional

def sanitize_pack_id(pack_id: str) -> str:
    if not pack_id or not re.match(r'^[a-zA-Z0-9_-]+$', pack_id):
        raise ValueError("Invalid pack ID format")
    return pack_id

def safe_extract_zip(zip_file: zipfile.ZipFile, target_dir: Path):
    target_dir = target_dir.resolve()
    for member in zip_file.infolist():
        member_path = (target_dir / member.filename).resolve()
        if not str(member_path).startswith(str(target_dir)):
            raise PermissionError(f"Path traversal detected in zip entry: {member.filename}")
    zip_file.extractall(target_dir)
~~~~~

~~~~~act
patch_file
backend/pack_manager.py
~~~~~
~~~~~python.old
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
~~~~~python.new
def import_pack_file(file_path: Path) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    if file_path.suffix == ".json":
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        pack_id = sanitize_pack_id(data.get("id", ""))
        target_dir = packs_dir / pack_id
        target_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy(file_path, target_dir / "pack.json")
        return data
    elif file_path.suffix in [".zip", ".rrpack"]:
        with zipfile.ZipFile(file_path, 'r') as zip_ref:
            safe_extract_zip(zip_ref, packs_dir)
        return {"status": "success"}
    else:
        raise ValueError("Unsupported format")
~~~~~

#### Acts 3: 调整 `renderer/render_worker.py` 日志打印前缀

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python.old
        # 5. 向 stdout 输出 JSON 进度
        progress = {
            "type": "PROGRESS",
            "current": i + 1,
            "total": count,
            "file": filename,
            "percentage": round(((i + 1) / count) * 100, 1)
        }
        print(json.dumps(progress), flush=True)
~~~~~
~~~~~python.new
        # 5. 向 stdout 输出 JSON 进度
        progress = {
            "type": "PROGRESS",
            "current": i + 1,
            "total": count,
            "file": filename,
            "percentage": round(((i + 1) / count) * 100, 1)
        }
        print(f"RENDERREF_LOG:{json.dumps(progress)}", flush=True)
~~~~~

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python.old
    print(json.dumps({"type": "FINISHED", "total": count}), flush=True)
~~~~~
~~~~~python.new
    print(f"RENDERREF_LOG:{json.dumps({'type': 'FINISHED', 'total': count})}", flush=True)
~~~~~

#### Acts 4: 修复前端 `practice.js` 倒计时动画卡死与 `api.js` WebSocket 断线自动重连

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~javascript.old
  function tick() {
    if (!isPaused) {
      const elapsed = Date.now() - startTime;
      const remaining = pausedTimeLeft - elapsed;

      if (remaining <= 0) {
        showImage(currentIndex + 1);
        return;
      }

      const pct = (remaining / (settings.duration * 1000)) * 100;
      timerFill.style.width = `${pct}%`;
    }
    animFrameId = requestAnimationFrame(tick);
  }
~~~~~
~~~~~javascript.new
  function tick() {
    if (!isPaused) {
      const elapsed = Date.now() - startTime;
      const remaining = pausedTimeLeft - elapsed;

      if (remaining <= 0) {
        showImage(currentIndex + 1);
      } else {
        const pct = (remaining / (settings.duration * 1000)) * 100;
        timerFill.style.width = `${pct}%`;
      }
    }
    animFrameId = requestAnimationFrame(tick);
  }
~~~~~

~~~~~act
patch_file
frontend/src/api.js
~~~~~
~~~~~javascript.old
export function subscribeProgress(onMessage) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/api/ws/progress`;
  const socket = new WebSocket(wsUrl);

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (e) {
      console.error('WS parse error', e);
    }
  };

  return socket;
}
~~~~~
~~~~~javascript.new
export function subscribeProgress(onMessage) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/api/ws/progress`;
  let socket = null;
  let reconnectTimer = null;

  function connect() {
    socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (e) {
        console.error('WS parse error', e);
      }
    };

    socket.onclose = () => {
      reconnectTimer = setTimeout(connect, 3000);
    };

    socket.onerror = () => {
      if (socket) socket.close();
    };
  }

  connect();

  return {
    close: () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket) socket.close();
    }
  };
}
~~~~~

### 下一步建议
1. **测试验证**：启动后端服务和前端界面，依次验证图包导入、全量导出、图片渲染与练习轮播逻辑。
2. **状态隔离与路由优化**：在后续迭代中，可将 `FastAPI` 的 `main.py` 拆分为 `APIRouter` 路由文件，并引入内存缓存机制减少 `list_packs` 对磁盘频繁读取的消耗。

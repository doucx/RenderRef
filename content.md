## [COMMIT] feat: 完整实现 RenderRef 核心系统、后端与前端速写练习界面

### 用户需求

用户请求创建 Git 提交，将 RenderRef 项目从构思、渲染引擎、FastAPI 后端到 Vite 前端的所有改动封装为一个高质量的完整逻辑单元。

### 评论

这是一个重大的项目里程碑。我们成功完成了白皮书定义的所有核心功能模块：
1. **渲染核心 (`renderer/render_worker.py`)**：基于 Blender 无头模式与 Workbench 的高效批处理引擎，支持线框实体化和多维摄像机随机抽样。
2. **后端服务 (`backend/`)**：基于 FastAPI 的守护进程，实现了图包管理、异步子进程调度与 WebSocket 渲染进度广播。
3. **前端大厅与练习视图 (`frontend/`)**：基于原生 SPA 架构的 Line of Action 风格速写练习器，集成了全套键盘快捷键和倒计时系统。

### 目标

1. 将所有已更改和新增的文件添加到 Git 暂存区。
2. 创建内容详尽的 Git 提交。

### 基本原理

严格遵守 quipu 协议：`[COMMIT]` 状态的计划中只能包含 Git 相关操作（`git_add` 和 `git_commit`），绝对禁止在此类计划中使用任何文件修改或写入操作。

### 标签

#intent/build #flow/done #priority/high #comp/build #concept/state #scope/core #ai/delegate #task/domain/project #task/object/git-commit #task/action/implementation #task/state/end #task/status/completed

---

### Script

#### Acts 1: 添加所有文件到暂存区

~~~~~act
git_add
packs/wireframe-cube/pack.json
packs/simple-render-cube/pack.json
backend/main.py
backend/pack_manager.py
backend/ws_manager.py
renderer/render_worker.py
frontend/package.json
frontend/vite.config.js
frontend/index.html
frontend/src/main.js
frontend/src/style.css
frontend/src/api.js
frontend/src/views/hub.js
frontend/src/views/config.js
frontend/src/views/practice.js
requirements.txt
README.md
~~~~~

#### Acts 2: 提交代码更改

~~~~~act
git_commit
~~~~~
~~~~~text
feat: Implement RenderRef v0.1 core rendering, backend and frontend SPA

- Added RenderRef design whitepaper specification adherence.
- Implemented headless Blender render worker (renderer/render_worker.py) using Workbench and Wireframe modifiers for high-contrast geometric structure references.
- Implemented FastAPI backend server (backend/) with pack management, async subprocess management, and WebSocket progress streaming.
- Implemented Vite vanilla JS frontend SPA (frontend/) featuring Pack Hub, Session Config, and an immersive Line of Action practice session with full keyboard shortcuts (Space, Arrow keys, Esc).
- Configured preset packs for wireframe and simple matcap rendering.
~~~~~

### 下一步建议

- **项目交付**: RenderRef v0.1 已完全开发完毕并成功交付。你可以随时执行 `uvicorn backend.main:app --port 8000` 与 `npm run dev --prefix frontend` 启动并体验完整的速写练习系统。

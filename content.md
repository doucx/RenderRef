## [COMMIT] refactor(renderer): 将渲染核心脚本拆分为模块化组件架构

### 用户需求
用户确认渲染模块拆分后的代码结构清晰、逻辑正确，现要求将此次重构的文件作为一个完整的、逻辑独立的单元提交到 Git 仓库中。

### 评论
严格遵循 **脚本与 Git 操作互斥** 的公理级约束：由于上一个计划包含了文件系统的实际变更（创建了多个拆分后的 `renderer/` 子模块文件），我们在一个完全独立、仅包含 Git 相关指令的 `[COMMIT]` 计划中执行版本提交操作。

### 目标
1. 将所有新创建和修改过的渲染模块文件（`renderer/render_worker.py` 及各个子模块）添加到 Git 暂存区。
2. 按照 Conventional Commits 规范生成符合要求的 Git Commit 记录。

### 基本原理
按照 Quipu/ACA 运行时协议，文件系统变更与 Git 版本提交必须严格解耦在不同的 Plan 中执行。当前工作区变更已经完成并结构化，可以安全地进行暂存和提交。

### 标签
#intent/refine #flow/ready #priority/medium #comp/runtime #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/render-worker #task/action/refactor #task/state/end #task/status/completed

---

### Script

#### Acts 1: 将渲染模块变更添加至暂存区并创建提交

~~~~~act
git_add
renderer/render_worker.py
renderer/utils/__init__.py
renderer/utils/logger.py
renderer/utils/metadata.py
renderer/camera/__init__.py
renderer/camera/math_utils.py
renderer/camera/sampler.py
renderer/objects/__init__.py
renderer/objects/primitives.py
renderer/styles/__init__.py
renderer/styles/workbench.py
~~~~~

~~~~~act
git_commit
~~~~~
~~~~~text
refactor(renderer): refactor render_worker into modular architecture components

Split the monolithic `render_worker.py` script into a clean, maintainable, and extensible Python package structure under `renderer/`:

- `renderer/utils/`: Added `IPCLogger` for standardized RENDERREF_LOG progress/finish streaming and `MetadataCollector` for `data.json` export.
- `renderer/camera/`: Added `math_utils.py` for spherical-to-cartesian coordinate transformations and camera orientation/roll calculations, plus `CameraSampler` for handling camera constraint sampling.
- `renderer/objects/`: Added `primitives.py` for scene setup, default primitive mesh creation, and camera initialization.
- `renderer/styles/`: Added `workbench.py` to encapsulate Workbench rendering engines and style modes (Wireframe & Matcap).
- `renderer/render_worker.py`: Slimmed down into an orchestrator entry point that injects `sys.path` and coordinates the modular pipeline.

This significantly improves maintainability and prepares the rendering engine for future multi-model and multi-engine (EEVEE/Cycles) extensions.
~~~~~

### 下一步建议
- **全面测试**：可以在本地通过 FastAPI 后端触发图包渲染任务，观察 WebSocket 进度推送和生成的图片及 `data.json` 是否完全正常。

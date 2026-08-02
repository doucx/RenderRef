## [COMMIT] refactor(core): 系统重构：修复后端崩溃、安全漏洞、定时器卡死与 WebSocket 重连

### 评论
所有重构改动已经完成。本次提交将核心 Bug、安全隐患以及前端交互缺陷进行了系统性修复，并大幅提升了后端大文件导出的稳定性。

### 目标
1. 创建包含所有重构改动的 Git 提交。

### 基本原理
按照 ACA 架构的“脚本与 Git 操作互斥”原则（`d3-constraint-quipu-plan-script-rules`），在所有文件系统变更（`patch_file`）执行完毕后，在独立的、后续的计划中执行 Git 暂存与提交操作。

### 标签
#intent/refine #flow/ready #priority/high #comp/runtime #concept/executor #scope/core #scope/dx #ai/instruct #task/domain/core #task/object/system-refactor #task/action/refactor #task/state/end

---

### Script

#### Acts 1: 添加更改并提交到 Git 仓库

~~~~~act
git_add
backend/main.py
backend/pack_manager.py
renderer/render_worker.py
frontend/src/views/practice.js
frontend/src/api.js
~~~~~

~~~~~act
git_commit
~~~~~
~~~~~text
refactor(core): System refactoring to fix critical bugs, security issues, and UX flaws

- **Backend / main.py**: Fixed missing `shutil` import causing crash on import; replaced in-memory `io.BytesIO()` zip export with `tempfile.NamedTemporaryFile` and `BackgroundTasks` to prevent OOM on large packs; isolated Blender stdout progress parsing with `RENDERREF_LOG:` prefix.
- **Backend / pack_manager.py**: Added `sanitize_pack_id` and `safe_extract_zip` to prevent Path Traversal and Zip Slip security vulnerabilities.
- **Renderer / render_worker.py**: Prefixed JSON progress updates with `RENDERREF_LOG:` to avoid stdout parsing pollution.
- **Frontend / practice.js**: Fixed the timer freeze bug where `requestAnimationFrame(tick)` stopped executing after the first image transition.
- **Frontend / api.js**: Added automatic reconnect logic to the WebSocket progress subscription.
~~~~~

### 下一步建议
- **运行测试或部署**：现在可以启动 Vite 开发服务器与 FastAPI 后端进行全面集成测试。

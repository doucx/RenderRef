已收到你的指令。现在我将生成一个 `[COMMIT]` 计划，将上述两步的所有改动（修复 `primitives.py` 的类型导入错误，以及增强后端子进程可观测性与日志收集）统一打包提交到 Git 仓库中。

## [COMMIT] fix(renderer & backend): 修复primitives导入错误并大幅提升渲染进程可观测性

### 用户需求
将之前修复的 `renderer/objects/primitives.py` 中缺失的 `Any` 导入以及后端 `backend/main.py` 增强的可观测性日志收集机制打包提交。

### 评论
这两项改动相辅相成：第一项修复了导致渲染崩溃的根源，第二项从系统架构层面确保了未来如果再发生任何 Blender 脚本崩溃或异常，能够直接将详细的错误堆栈输出到控制台并通知前端，极大地提升了 DX（开发者体验）和系统的鲁棒性。

### 目标
执行 `git add` 并创建结构清晰、内容详尽的 Git Commit。

### 基本原理
按照 Quipu 协议的“脚本与 Git 操作互斥”原则，所有文件系统变更已经完成并在环境中准备就绪。本计划专注于封装 Git 提交动作，为这一阶段的工作画上完整的句号。

### 标签
#intent/tooling #flow/ready #priority/high #comp/engine #comp/runtime #scope/core #scope/dx #ai/instruct #task/domain/renderer #task/object/git-commit #task/action/integration #task/state/end

---

### Script

#### Acts 1: 添加更改到暂存区

将修改后的 `renderer/objects/primitives.py` 和 `backend/main.py` 添加到 Git 暂存区。

~~~~~act
git_add
renderer/objects/primitives.py
backend/main.py
~~~~~

#### Acts 2: 创建 Git 提交

为本次改进创建规范的提交记录。

~~~~~act
git_commit
~~~~~
~~~~~text
fix(renderer & backend): fix primitives import error and enhance process observability

1. Fixes a 'NameError: name 'Any' is not defined' crash in renderer/objects/primitives.py
   caused by using 'Tuple[Any, Any]' type annotation without importing 'Any' from 'typing'.
2. Significantly improves backend observability by capturing and streaming all non-JSON
   Blender stdout/stderr output directly to the backend terminal console.
3. Implements a rolling error log buffer (last 50 lines) in backend/main.py that automatically
   extracts and broadcasts the tail context when the Blender subprocess exits with a non-zero code,
   enabling immediate and clear error feedback on both backend logs and frontend UI.
~~~~~

### 下一步建议
- **测试验证**: 建议重新启动后端服务，在前端点击图包的“生成图片”，确认控制台能够实时打印渲染日志，且如有异常可直观展示。
- **功能拓展**: 后续可考虑为前端渲染进度弹窗增加一个“查看详细日志”的折叠面板，直接在 UI 中呈现后端捕获的 Blender 原始输出。

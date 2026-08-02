## [COMMIT] refactor(frontend): 将图包卡片次要操作合并至更多下拉菜单

### 用户需求
用户确认之前的 UI 重构效果符合预期，现要求将修改后的前端样式与视图文件作为一个完整的、逻辑独立的单元提交到 Git 仓库中。

### 评论
严格遵循 **脚本与 Git 操作互斥** 的公理级约束：由于上一个计划包含了文件系统的实际变更（`patch_file`），我们在一个完全独立、仅包含 Git 相关指令的 `[COMMIT]` 计划中执行版本提交操作。

### 目标
1. 将所有修改过的前端源文件和样式文件添加到 Git 暂存区。
2. 按照 Conventional Commits 规范生成符合要求的 Git Commit 记录。

### 基本原理
按照 Quipu/ACA 运行时协议，文件系统变更与 Git 版本提交必须严格解耦在不同的 Plan 中执行。当前工作区变更已经过验证，可以安全地进行暂存和提交。

### 标签
#intent/refine #flow/ready #priority/medium #comp/interfaces #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/pack-card-dropdown #task/action/refactor #task/state/end #task/status/completed

---

### Script

#### Acts 1: 将变更添加至暂存区并创建提交

~~~~~act
git_add
frontend/src/style.css
frontend/src/views/hub.js
~~~~~

~~~~~act
git_commit
~~~~~
~~~~~text
refactor(frontend): consolidate pack card secondary actions into a '...' dropdown menu

Cleaned up the pack card bottom action bar in the Hub view by grouping secondary actions (Export Config, Export Full Pack, Clear Images, and Delete) under a clean '...' (Dropdown) menu.

- Added CSS styles for `.dropdown`, `.dropdown-menu`, `.dropdown-item`, and `.dropdown-divider` in `style.css` with smooth transitions and danger-state styling for deletion.
- Refactored `hub.js` pack card HTML generation to house configuration export, full package export, image clearing, and pack deletion inside a popup menu.
- Added event listeners for toggle expansion, state toggling, and outside-click auto-closing of dropdown menus.

This significantly declutters the pack card layout and improves overall visual hierarchy.
~~~~~

### 下一步建议
- **全面测试**：可以在本地运行 `npm run dev` 启动前端应用，测试各个图包卡片的下拉菜单、导出配置、清除图片等功能在各种分辨率下的表现。

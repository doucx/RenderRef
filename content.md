根据 ACA 运行时协议和指令级约束（“脚本与 Git 操作互斥”），现在我们进入独立的 Git 提交阶段。我将生成一个包含 `git_add` 和 `git_commit` 的 `[COMMIT]` 计划，把前面完成的代码修改作为独立的逻辑单元进行提交。

## [COMMIT] feat(backend,frontend): Add pack CRUD, config editing and image clearing features

### 用户需求
用户确认无误并要求对前面所做的增删改功能创建 Git 提交。

### 评论
该提交将所有新增的图包管理能力（包括删除图包、清除图包缓存渲染图、新建图包和图形化修改图包 `render_config` 参数等）作为一个完整的特性单元提交进版本历史，保证了提交记录的原子性。

### 目标
1. 使用 `git add` 将后端 `pack_manager.py`、`main.py` 以及前端 `api.js`、`hub.js`、`main.js` 和新创建的 `pack_editor.js` 添加至暂存区。
2. 使用 `git commit` 创建结构清晰的 commit 记录。

### 基本原理
遵循 Git 最佳实践，将所有实现新特性的相关修改打包成一个具有描述性的 Conventional Commit。

### 标签
#intent/build #flow/ready #priority/high #comp/engine #comp/cli #scope/core #scope/ux #ai/instruct #task/domain/management #task/object/pack-crud #task/action/feature #task/state/end

---

### Script

#### Acts 1: 添加修改到暂存区

将所有的后端和前端改动文件添加到 Git 暂存区。

~~~~~act
git_add
backend/pack_manager.py
backend/main.py
frontend/src/api.js
frontend/src/views/hub.js
frontend/src/views/pack_editor.js
frontend/src/main.js
~~~~~

#### Acts 2: 提交代码变更

提交关于图包增删改查和配置管理的完整特性。

~~~~~act
git_commit
~~~~~
~~~~~text
feat(backend,frontend): Add pack CRUD, config editing and image clearing features

- Backend: Added backend handlers and FastAPI endpoints for pack deletion (DELETE /api/packs/{pack_id}), rendered image clearing (DELETE /api/packs/{pack_id}/rendered), pack creation (POST /api/packs), and pack configuration update (PUT /api/packs/{pack_id} with clear_rendered support).
- Frontend API: Implemented corresponding wrapper functions in api.js.
- Frontend Views:
  - Created pack_editor.js view to support creating new packs and editing render parameters interactively.
  - Updated hub.js to include "New Pack", "Configure", "Clear Images", and "Delete" action buttons.
  - Integrated pack_editor route in main.js.
~~~~~

### 下一步建议
- **执行集成测试**：在本地运行后端服务与前端 Vite 开发服务器，进行全面的交互测试。
- **构建生产包**：通过 `npm run build` 测试前端打包构建产物是否无误。

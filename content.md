好的，我将为你设计并将图包卡片中的“🧹 清除图片”、“导出完整包”、“导出配置”、“🗑️ 删除”等次要/管理类操作统一整合到一个简洁的 `...`（更多操作）下拉菜单中，以精简卡片底部的按钮布局。

以下是相应的 Quipu 改进计划：

## [WIP] refactor(frontend): 将图包卡片次要操作合并至更多菜单 (dropdown)

### 用户需求
用户需要将图包卡片（pack-card）底部的“🧹 清除图片”、“导出完整包”、“导出配置”、“🗑️ 删除”等按钮收纳到一个 `...` (Dropdown) 更多操作下拉菜单中，仅在卡片外部保留“🚀 开始练习 / ⚡ 生成图片”以及“⚙️ 配置图包”这两个核心主动作，从而提升 UI 整体的可读性与整洁度。

### 评论
当前图包卡片展示的按钮较多，在小屏或多卡片排列时显得较为拥挤。采用下拉菜单收纳导出、清除图片和危险删除等非高频操作，能够有效突出核心交互路径，符合现代 Web 应用的视觉设计规范。

### 目标
1. 在 `style.css` 中增加极简、响应迅速的 Dropdown 菜单及其子项（包含危险红字样式与分割线）的 CSS 样式。
2. 重构 `hub.js` 中卡片的 HTML 渲染结构，引入 `...` 更多操作按钮和 `.dropdown-menu` 下拉菜单。
3. 在 `hub.js` 中增加下拉选单的展开/收起、互斥显示与点击空白区域自动关闭的交互逻辑。

### 基本原理
通过绝对定位（Absolute Positioning）实现下拉菜单相对于 `...` 按钮的浮动展示。使用事件冒泡拦截（`stopPropagation`）与全局 `document` 点击监听机制实现菜单的开闭控制，同时保持现有的动作事件监听类名（如 `.export-cfg-btn`、`.del-pack-btn` 等）不变，确保后端接口调用与交互逻辑平滑无缝过渡。

### 标签
#intent/refine #flow/ready #priority/medium #comp/interfaces #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/pack-card-dropdown #task/action/refactor #task/state/begin #task/status/active

---

### Script

#### Acts 1: 在 `style.css` 中添加下拉菜单样式

~~~~~act
patch_file
frontend/src/style.css
~~~~~
~~~~~css.old
.toast-info {
  border-left: 4px solid var(--primary-color);
}
~~~~~
~~~~~css.new
.toast-info {
  border-left: 4px solid var(--primary-color);
}

/* Dropdown Menu */
.dropdown {
  position: relative;
  display: inline-block;
}

.dropdown-menu {
  display: none;
  position: absolute;
  right: 0;
  top: 100%;
  margin-top: 0.25rem;
  background-color: var(--surface-color);
  border: 1px solid var(--border-color);
  border-radius: 0.5rem;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5);
  min-width: 140px;
  z-index: 50;
  overflow: hidden;
}

.dropdown-menu.show {
  display: flex;
  flex-direction: column;
}

.dropdown-item {
  background: none;
  border: none;
  color: var(--text-main);
  padding: 0.6rem 1rem;
  text-align: left;
  font-size: 0.875rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  transition: background-color 0.15s;
}

.dropdown-item:hover {
  background-color: var(--surface-hover);
}

.dropdown-item.danger {
  color: #ef4444;
}

.dropdown-item.danger:hover {
  background-color: rgba(239, 68, 68, 0.1);
}

.dropdown-divider {
  height: 1px;
  background-color: var(--border-color);
  margin: 0.25rem 0;
}
~~~~~

#### Acts 2: 更新 `hub.js` 中的卡片 DOM 结构与下拉菜单交互逻辑

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
          <div class="pack-actions">
            ${pack.is_rendered ? `
              <button class="btn start-btn" data-id="${pack.id}">🚀 开始练习</button>
            ` : `
              <button class="btn gen-btn" data-id="${pack.id}">⚡ 生成图片</button>
            `}
            <button class="btn btn-secondary edit-cfg-btn" data-id="${pack.id}">⚙️ 配置图包</button>
            ${pack.is_rendered ? `
              <button class="btn btn-secondary clear-img-btn" data-id="${pack.id}">🧹 清除图片</button>
              <button class="btn btn-secondary export-full-btn" data-id="${pack.id}">导出完整包</button>
            ` : ''}
            <button class="btn btn-secondary export-cfg-btn" data-id="${pack.id}">导出配置</button>
            <button class="btn btn-secondary del-pack-btn" data-id="${pack.id}" style="color:#ef4444; border-color:#ef4444;">🗑️ 删除</button>
          </div>
~~~~~
~~~~~javascript.new
          <div class="pack-actions">
            ${pack.is_rendered ? `
              <button class="btn start-btn" data-id="${pack.id}">🚀 开始练习</button>
            ` : `
              <button class="btn gen-btn" data-id="${pack.id}">⚡ 生成图片</button>
            `}
            <button class="btn btn-secondary edit-cfg-btn" data-id="${pack.id}">⚙️ 配置图包</button>
            <div class="dropdown">
              <button class="btn btn-secondary dropdown-toggle" data-id="${pack.id}">•••</button>
              <div class="dropdown-menu">
                <button class="dropdown-item export-cfg-btn" data-id="${pack.id}">⚙️ 导出配置</button>
                ${pack.is_rendered ? `
                  <button class="dropdown-item export-full-btn" data-id="${pack.id}">📦 导出完整包</button>
                  <button class="dropdown-item clear-img-btn" data-id="${pack.id}">🧹 清除图片</button>
                ` : ''}
                <div class="dropdown-divider"></div>
                <button class="dropdown-item danger del-pack-btn" data-id="${pack.id}">🗑️ 删除</button>
              </div>
            </div>
          </div>
~~~~~

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
      // 绑定事件
      packGrid.querySelectorAll('.start-btn').forEach(btn => {
~~~~~
~~~~~javascript.new
      // 下拉菜单切换事件
      packGrid.querySelectorAll('.dropdown-toggle').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const menu = btn.nextElementSibling;
          const isShow = menu.classList.contains('show');
          container.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('show'));
          if (!isShow) {
            menu.classList.add('show');
          }
        };
      });

      // 绑定事件
      packGrid.querySelectorAll('.start-btn').forEach(btn => {
~~~~~

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
  loadPacks();
  return { reload: loadPacks };
}
~~~~~
~~~~~javascript.new
  // 全局点击关闭下拉菜单
  const handleDocumentClick = () => {
    container.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('show'));
  };
  document.addEventListener('click', handleDocumentClick);

  loadPacks();
  return { reload: loadPacks };
}
~~~~~

### 下一步建议
- **视觉走查**：在浏览器中测试图包大厅，验证点击 `...` 选单时下拉菜单能否正常展开、收起以及互斥关闭。
- **Git 提交**：在用户确认界面效果正常后，生成独立的 `[COMMIT]` 计划以保存代码改动。

完全赞同这一改进方案。

将阻断性提示框（`alert`）替换为非侵入式的右下角 Toast 悬浮通知，能够大大提升 Web 应用的流转流畅度和交互舒适感。同时，在破坏性或涉及数据清除的操作（如删除图包、配置变更后清理已有图片）上，保留标准的二次确认对话框（`confirm`），既保障了安全性，又极大提升了体验。

我已经为你规划并准备了完整的修改方案。

## [WIP] refactor: 取消阻断性提示框，替换为右下角 Toast 悬浮窗通知

### 用户需求
用户希望取消所有阻断性的弹窗提示（如“图包删除成功”、“图包导入成功”等 `alert` 对话框），将其替换为位于页面右下角的悬浮消息提示框（Toast Notification），避免中断用户在界面上的流畅操作。

### 评论
使用模态 alert 会强行夺取用户焦点并打断操作连贯性。将这些非破坏性操作的反馈改为 Toast 悬浮通知，符合现代 Web UI/UX 规范，极大改善了操作体验。注意：对于包含确认/取消行为的风险操作（如“是否确认删除图包”），继续保留 `confirm()` 二次确认机制。

### 目标
1. **新建 Toast 通知工具组件 (`frontend/src/utils/toast.js`)**：提供 `showToast(message, type)` 函数，支持 `success`、`error`、`warning`、`info` 等不同状态。
2. **样式支持 (`frontend/src/style.css`)**：在样式表中添加右下角 Toast 悬浮窗的固定定位、磨砂玻璃背景、进出场过渡动画及类型侧边颜色标识。
3. **全局替换提示 (`main.js`, `hub.js`, `practice.js`, `pack_editor.js`)**：将所有阻断性 `alert(...)` 替换为调用 `showToast` 方法。

### 基本原理
通过在 DOM 中挂载一个固定在右下角 (`position: fixed; bottom: 20px; right: 20px`) 的 `toast-container`，每次调用 `showToast` 时向其中插入一个新的通知节点。节点利用 CSS `transition` 实现滑入与渐隐动画，并在显示一定时间（默认 3 秒）后自动销毁并从 DOM 中移除。

### 标签
#intent/refine #flow/ready #priority/medium #comp/interfaces #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/toast-notification #task/action/refactor #task/state/begin #task/status/active

---

### Script

#### Acts 1: 创建 Toast 通知工具模块

新建 `frontend/src/utils/toast.js` 文件，实现可自动销毁并带有过渡动画的 Toast 通知管理器。

~~~~~act
write_file
frontend/src/utils/toast.js
~~~~~
~~~~~javascript
export function showToast(message, type = 'info', duration = 3000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${message}</span>`;

  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  setTimeout(() => {
    toast.classList.remove('show');
    toast.addEventListener('transitionend', () => {
      toast.remove();
      if (container.childNodes.length === 0) {
        container.remove();
      }
    });
  }, duration);
}
~~~~~

#### Acts 2: 补充 Toast 组件的样式声明

在 `frontend/src/style.css` 尾部追加 Toast 容器与悬浮卡片的 CSS 样式规则。

~~~~~act
patch_file
frontend/src/style.css
~~~~~
~~~~~css.old
.progress-fill {
  height: 100%;
  background: var(--primary-color);
  width: 0%;
  transition: width 0.3s ease;
}
~~~~~
~~~~~css.new
.progress-fill {
  height: 100%;
  background: var(--primary-color);
  width: 0%;
  transition: width 0.3s ease;
}

/* Toast Notification */
.toast-container {
  position: fixed;
  bottom: 20px;
  right: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  z-index: 9999;
  pointer-events: none;
}

.toast {
  padding: 0.75rem 1.25rem;
  background: var(--surface-color);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  border-radius: 0.5rem;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.3s ease, transform 0.3s ease;
  pointer-events: auto;
  min-width: 200px;
}

.toast.show {
  opacity: 1;
  transform: translateY(0);
}

.toast-success {
  border-left: 4px solid var(--accent-green);
}

.toast-error {
  border-left: 4px solid #ef4444;
}

.toast-warning {
  border-left: 4px solid #f59e0b;
}

.toast-info {
  border-left: 4px solid var(--primary-color);
}
~~~~~

#### Acts 3: 在大厅视图 (hub.js) 中替换 alert 对话框

更新 `frontend/src/views/hub.js`，使用 `showToast` 处理生成、导入、删除、清除图包时的各种状态提示。

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
import { getPacks, generatePack, importPack, getExportUrl } from '../api.js';

import { deletePack, clearPackImages } from '../api.js';

export function renderHub(container, onStartConfig, onOpenProgress, onCreateNewPack, onEditPackConfig) {
~~~~~
~~~~~javascript.new
import { getPacks, generatePack, importPack, getExportUrl } from '../api.js';

import { deletePack, clearPackImages } from '../api.js';
import { showToast } from '../utils/toast.js';

export function renderHub(container, onStartConfig, onOpenProgress, onCreateNewPack, onEditPackConfig) {
~~~~~

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
      packGrid.querySelectorAll('.gen-btn').forEach(btn => {
        btn.onclick = async () => {
          try {
            await generatePack(btn.dataset.id);
            onOpenProgress(btn.dataset.id);
          } catch (e) {
            alert('触发渲染失败: ' + e.message);
          }
        };
      });
~~~~~
~~~~~javascript.new
      packGrid.querySelectorAll('.gen-btn').forEach(btn => {
        btn.onclick = async () => {
          try {
            await generatePack(btn.dataset.id);
            onOpenProgress(btn.dataset.id);
          } catch (e) {
            showToast('触发渲染失败: ' + e.message, 'error');
          }
        };
      });
~~~~~

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
      packGrid.querySelectorAll('.clear-img-btn').forEach(btn => {
        btn.onclick = async () => {
          if (confirm(`确定要清除图包 [${btn.dataset.id}] 已生成的渲染图片吗？`)) {
            try {
              await clearPackImages(btn.dataset.id);
              alert('图片已清除');
              loadPacks();
            } catch (err) {
              alert('清除失败: ' + err.message);
            }
          }
        };
      });

      packGrid.querySelectorAll('.del-pack-btn').forEach(btn => {
        btn.onclick = async () => {
          if (confirm(`⚠️ 确定要彻底删除图包 [${btn.dataset.id}] 及其所有相关文件吗？此操作不可恢复！`)) {
            try {
              await deletePack(btn.dataset.id);
              alert('图包删除成功！');
              loadPacks();
            } catch (err) {
              alert('删除失败: ' + err.message);
            }
          }
        };
      });
~~~~~
~~~~~javascript.new
      packGrid.querySelectorAll('.clear-img-btn').forEach(btn => {
        btn.onclick = async () => {
          if (confirm(`确定要清除图包 [${btn.dataset.id}] 已生成的渲染图片吗？`)) {
            try {
              await clearPackImages(btn.dataset.id);
              showToast('图片已清除', 'success');
              loadPacks();
            } catch (err) {
              showToast('清除失败: ' + err.message, 'error');
            }
          }
        };
      });

      packGrid.querySelectorAll('.del-pack-btn').forEach(btn => {
        btn.onclick = async () => {
          if (confirm(`⚠️ 确定要彻底删除图包 [${btn.dataset.id}] 及其所有相关文件吗？此操作不可恢复！`)) {
            try {
              await deletePack(btn.dataset.id);
              showToast('图包删除成功！', 'success');
              loadPacks();
            } catch (err) {
              showToast('删除失败: ' + err.message, 'error');
            }
          }
        };
      });
~~~~~

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
  importInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await importPack(file);
      alert('图包导入成功！');
      loadPacks();
    } catch (err) {
      alert('导入失败: ' + err.message);
    }
  };
~~~~~
~~~~~javascript.new
  importInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await importPack(file);
      showToast('图包导入成功！', 'success');
      loadPacks();
    } catch (err) {
      showToast('导入失败: ' + err.message, 'error');
    }
  };
~~~~~

#### Acts 4: 在图包编辑器视图 (pack_editor.js) 中替换 alert 对话框

更新 `frontend/src/views/pack_editor.js`，将保存、验证及错误等对话框替换为 Toast。

~~~~~act
patch_file
frontend/src/views/pack_editor.js
~~~~~
~~~~~javascript.old
import { createPack, updatePack, getPacks } from '../api.js';

export async function renderPackEditor(container, packId, onSaveSuccess, onCancel) {
~~~~~
~~~~~javascript.new
import { createPack, updatePack, getPacks } from '../api.js';
import { showToast } from '../utils/toast.js';

export async function renderPackEditor(container, packId, onSaveSuccess, onCancel) {
~~~~~

~~~~~act
patch_file
frontend/src/views/pack_editor.js
~~~~~
~~~~~javascript.old
    } catch (e) {
      alert('加载图包配置失败: ' + e.message);
      onCancel();
      return;
    }
~~~~~
~~~~~javascript.new
    } catch (e) {
      showToast('加载图包配置失败: ' + e.message, 'error');
      onCancel();
      return;
    }
~~~~~

~~~~~act
patch_file
frontend/src/views/pack_editor.js
~~~~~
~~~~~javascript.old
  container.querySelector('#save-btn').onclick = async () => {
    try {
      const targetId = isNew ? container.querySelector('#input-id').value.trim() : packId;
      if (!targetId) return alert('请输入有效的图包 ID');

      const name = container.querySelector('#input-name').value.trim();
      if (!name) return alert('请输入图包名称');
~~~~~
~~~~~javascript.new
  container.querySelector('#save-btn').onclick = async () => {
    try {
      const targetId = isNew ? container.querySelector('#input-id').value.trim() : packId;
      if (!targetId) return showToast('请输入有效的图包 ID', 'warning');

      const name = container.querySelector('#input-name').value.trim();
      if (!name) return showToast('请输入图包名称', 'warning');
~~~~~

~~~~~act
patch_file
frontend/src/views/pack_editor.js
~~~~~
~~~~~javascript.old
      if (isNew) {
        await createPack(updatedPackData);
        alert('新建图包成功！');
        onSaveSuccess(targetId);
      } else {
        let clearRendered = false;
        if (isRendered) {
          clearRendered = confirm('检测到当前图包已有生成的图片。修改配置后，是否删除现有的渲染图片？\n\n点击“确定”将删除已生成的图片；点击“取消”将仅更新配置。');
        }
        await updatePack(targetId, updatedPackData, clearRendered);
        alert('更新配置成功！');
        onSaveSuccess(targetId);
      }
    } catch (err) {
      alert('保存失败: ' + err.message);
    }
~~~~~
~~~~~javascript.new
      if (isNew) {
        await createPack(updatedPackData);
        showToast('新建图包成功！', 'success');
        onSaveSuccess(targetId);
      } else {
        let clearRendered = false;
        if (isRendered) {
          clearRendered = confirm('检测到当前图包已有生成的图片。修改配置后，是否删除现有的渲染图片？\n\n点击“确定”将删除已生成的图片；点击“取消”将仅更新配置。');
        }
        await updatePack(targetId, updatedPackData, clearRendered);
        showToast('更新配置成功！', 'success');
        onSaveSuccess(targetId);
      }
    } catch (err) {
      showToast('保存失败: ' + err.message, 'error');
    }
~~~~~

#### Acts 5: 在练习视图 (practice.js) 中替换 alert 对话框

更新 `frontend/src/views/practice.js` 的错误加载提示。

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~javascript.old
import { getPackImageData } from '../api.js';

export async function renderPractice(container, packId, settings, onExit) {
  let images = [];
  try {
    images = await getPackImageData(packId);
    if (settings.order === 'shuffle') {
      images = [...images].sort(() => Math.random() - 0.5);
    }
  } catch (e) {
    alert('加载练习数据失败: ' + e.message);
    onExit();
    return;
  }
~~~~~
~~~~~javascript.new
import { getPackImageData } from '../api.js';
import { showToast } from '../utils/toast.js';

export async function renderPractice(container, packId, settings, onExit) {
  let images = [];
  try {
    images = await getPackImageData(packId);
    if (settings.order === 'shuffle') {
      images = [...images].sort(() => Math.random() - 0.5);
    }
  } catch (e) {
    showToast('加载练习数据失败: ' + e.message, 'error');
    onExit();
    return;
  }
~~~~~

#### Acts 6: 在入口文件 (main.js) 中替换 WebSocket 渲染失败提示

更新 `frontend/src/main.js` 中的渲染失败消息捕捉。

~~~~~act
patch_file
frontend/src/main.js
~~~~~
~~~~~javascript.old
import './style.css';
import { subscribeProgress } from './api.js';
import { renderHub } from './views/hub.js';
import { renderConfig } from './views/config.js';
import { renderPractice } from './views/practice.js';
import { renderPackEditor } from './views/pack_editor.js';
~~~~~
~~~~~javascript.new
import './style.css';
import { subscribeProgress } from './api.js';
import { showToast } from './utils/toast.js';
import { renderHub } from './views/hub.js';
import { renderConfig } from './views/config.js';
import { renderPractice } from './views/practice.js';
import { renderPackEditor } from './views/pack_editor.js';
~~~~~

~~~~~act
patch_file
frontend/src/main.js
~~~~~
~~~~~javascript.old
  } else if (msg.status === 'FAILED' || msg.status === 'ERROR') {
    alert('渲染出错了: ' + (msg.message || '未知错误'));
    modal.style.display = 'none';
  }
~~~~~
~~~~~javascript.new
  } else if (msg.status === 'FAILED' || msg.status === 'ERROR') {
    showToast('渲染出错了: ' + (msg.message || '未知错误'), 'error');
    modal.style.display = 'none';
  }
~~~~~

### 下一步建议
1. **测试验证**：运行前端开发服务（`npm run dev`），在浏览器中测试图包新建、修改、导出、导入及删除等操作，观察右下角 Toast 悬浮窗的滑动滑出动画与样式表现。
2. **扩展图标支持**：后续可考虑在 `showToast` 中支持嵌入图标（如 `✔`, `✖`, `⚠`, `ℹ`），以增强信息的可读性。

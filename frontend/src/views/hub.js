import { getPacks, generatePack, importPack, getExportUrl } from '../api.js';

import { deletePack, clearPackImages } from '../api.js';
import { showToast } from '../utils/toast.js';

export function renderHub(container, onStartConfig, onOpenProgress, onCreateNewPack, onEditPackConfig) {
  container.innerHTML = `
    <header class="app-header">
      <div class="app-title">RenderRef</div>
      <div style="display:flex; gap:0.5rem;">
        <button class="btn" id="create-pack-btn">➕ 新建图包</button>
        <label class="btn btn-secondary">
          📥 导入图包
          <input type="file" id="import-input" accept=".json,.zip,.rrpack" style="display:none" />
        </label>
      </div>
    </header>
    <main class="hub-container">
      <h2>练习图包</h2>
      <div class="pack-grid" id="pack-grid">
        <p>加载中...</p>
      </div>
    </main>
  `;

  const packGrid = container.querySelector('#pack-grid');
  const importInput = container.querySelector('#import-input');

  async function loadPacks() {
    try {
      const packs = await getPacks();
      packGrid.innerHTML = packs.map(pack => {
        const bgStyle = pack.is_rendered ? `style="--bg-url: url('/packs/${pack.id}/images/cube_000.png');"` : '';
        const bgClass = pack.is_rendered ? 'has-bg' : '';
        return `
        <div class="pack-card ${bgClass}" ${bgStyle}>
          <div>
            <div class="pack-title">${pack.name}</div>
            <div class="pack-desc">${pack.description}</div>
            <div class="pack-meta">
              <span class="badge ${pack.is_rendered ? 'badge-green' : 'badge-yellow'}">
                ${pack.is_rendered ? `已生成 (${pack.image_count} 张)` : '未生成'}
              </span>
            </div>
          </div>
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
        </div>
      `;
      }).join('');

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
        btn.onclick = () => onStartConfig(btn.dataset.id);
      });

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

      packGrid.querySelectorAll('.export-cfg-btn').forEach(btn => {
        btn.onclick = () => window.location.href = getExportUrl(btn.dataset.id, 'config');
      });

      packGrid.querySelectorAll('.export-full-btn').forEach(btn => {
        btn.onclick = () => window.location.href = getExportUrl(btn.dataset.id, 'full');
      });

      packGrid.querySelectorAll('.edit-cfg-btn').forEach(btn => {
        btn.onclick = () => onEditPackConfig(btn.dataset.id);
      });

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

    } catch (e) {
      packGrid.innerHTML = `<p style="color:red">加载图包失败: ${e.message}</p>`;
    }
  }

  container.querySelector('#create-pack-btn').onclick = onCreateNewPack;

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

  // 全局点击关闭下拉菜单
  const handleDocumentClick = () => {
    container.querySelectorAll('.dropdown-menu').forEach(m => m.classList.remove('show'));
  };
  document.addEventListener('click', handleDocumentClick);

  loadPacks();
  return { reload: loadPacks };
}
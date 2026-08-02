import { getPacks, generatePack, importPack, getExportUrl } from '../api.js';

export function renderHub(container, onStartConfig, onOpenProgress) {
  container.innerHTML = `
    <header class="app-header">
      <div class="app-title">RenderRef</div>
      <label class="btn btn-secondary">
        📥 导入图包
        <input type="file" id="import-input" accept=".json,.zip,.rrpack" style="display:none" />
      </label>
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
      packGrid.innerHTML = packs.map(pack => `
        <div class="pack-card">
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
            <button class="btn btn-secondary export-cfg-btn" data-id="${pack.id}">导出配置</button>
            ${pack.is_rendered ? `
              <button class="btn btn-secondary export-full-btn" data-id="${pack.id}">导出完整包</button>
            ` : ''}
          </div>
        </div>
      `).join('');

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
            alert('触发渲染失败: ' + e.message);
          }
        };
      });

      packGrid.querySelectorAll('.export-cfg-btn').forEach(btn => {
        btn.onclick = () => window.location.href = getExportUrl(btn.dataset.id, 'config');
      });

      packGrid.querySelectorAll('.export-full-btn').forEach(btn => {
        btn.onclick = () => window.location.href = getExportUrl(btn.dataset.id, 'full');
      });

    } catch (e) {
      packGrid.innerHTML = `<p style="color:red">加载图包失败: ${e.message}</p>`;
    }
  }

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

  loadPacks();
  return { reload: loadPacks };
}
import { createPack, updatePack, getPacks } from '../api.js';
import { showToast } from '../utils/toast.js';

export async function renderPackEditor(container, packId, onSaveSuccess, onCancel) {
  const isNew = !packId;
  let packData = {
    id: '',
    name: '',
    description: '',
    author: 'RenderRef User',
    render_config: {
      count: 30,
      resolution: [800, 800],
      style: { mode: 'SIMPLE_MATCAP', background: 'SOLID_WHITE' },
      camera_constraints: {
        pitch_range: [-45, 45],
        yaw_range: [0, 360],
        roll_range: [-15, 15],
        distance_range: [4.0, 11.0],
        focal_lengths: [24, 35, 50, 85]
      }
    }
  };

  let isRendered = false;

  if (!isNew) {
    try {
      const packs = await getPacks();
      const existing = packs.find(p => p.id === packId);
      if (existing) {
        packData = JSON.parse(JSON.stringify(existing));
        isRendered = !!existing.is_rendered;
      }
    } catch (e) {
      showToast('加载图包配置失败: ' + e.message, 'error');
      onCancel();
      return;
    }
  }

  const renderCfg = packData.render_config || {};
  const camCfg = renderCfg.camera_constraints || {};
  const styleCfg = renderCfg.style || {};

  container.innerHTML = `
    <header class="app-header">
      <button class="btn btn-secondary" id="cancel-btn">← 取消</button>
      <div class="app-title">${isNew ? '新建图包' : '修改图包配置'}</div>
      <div></div>
    </header>
    <main class="hub-container" style="max-width: 700px;">
      <div class="pack-card" style="display:flex; flex-direction:column; gap:1.25rem;">
        <h3>⚙️ ${isNew ? '创建新图包参数' : `编辑图包 (${packId})`}</h3>
        
        ${isNew ? `
        <div>
          <label style="display:block; margin-bottom:0.25rem; font-weight:600;">图包 ID (英文字母/数字/下划线)</label>
          <input type="text" id="input-id" value="" placeholder="e.g. my-custom-cube" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
        </div>
        ` : ''}

        <div>
          <label style="display:block; margin-bottom:0.25rem; font-weight:600;">图包名称</label>
          <input type="text" id="input-name" value="${packData.name || ''}" placeholder="图包名称" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
        </div>

        <div>
          <label style="display:block; margin-bottom:0.25rem; font-weight:600;">图包描述</label>
          <textarea id="input-desc" style="width:100%; height:60px; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;">${packData.description || ''}</textarea>
        </div>

        <hr style="border-color:var(--border-color);" />

        <h4>🎨 渲染配置 (render_config)</h4>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <div>
            <label style="display:block; margin-bottom:0.25rem; font-weight:600;">生成数量 (张)</label>
            <input type="number" id="input-count" value="${renderCfg.count || 30}" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
          </div>
          <div>
            <label style="display:block; margin-bottom:0.25rem; font-weight:600;">渲染模式</label>
            <select id="select-mode" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;">
              <option value="SIMPLE_MATCAP" ${styleCfg.mode === 'SIMPLE_MATCAP' ? 'selected' : ''}>SIMPLE_MATCAP (明暗光影)</option>
              <option value="WIREFRAME_ONLY" ${styleCfg.mode === 'WIREFRAME_ONLY' ? 'selected' : ''}>WIREFRAME_ONLY (轮廓线框)</option>
            </select>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <div>
            <label style="display:block; margin-bottom:0.25rem; font-weight:600;">Pitch 范围 (俯仰角: Min, Max)</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" id="input-pitch-min" value="${(camCfg.pitch_range && camCfg.pitch_range[0]) ?? -45}" style="width:50%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
              <input type="number" id="input-pitch-max" value="${(camCfg.pitch_range && camCfg.pitch_range[1]) ?? 45}" style="width:50%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
            </div>
          </div>
          <div>
            <label style="display:block; margin-bottom:0.25rem; font-weight:600;">Yaw 范围 (偏航角: Min, Max)</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" id="input-yaw-min" value="${(camCfg.yaw_range && camCfg.yaw_range[0]) ?? 0}" style="width:50%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
              <input type="number" id="input-yaw-max" value="${(camCfg.yaw_range && camCfg.yaw_range[1]) ?? 360}" style="width:50%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
            </div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <div>
            <label style="display:block; margin-bottom:0.25rem; font-weight:600;">距离范围 (Distance: Min, Max)</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" step="0.5" id="input-dist-min" value="${(camCfg.distance_range && camCfg.distance_range[0]) ?? 4.0}" style="width:50%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
              <input type="number" step="0.5" id="input-dist-max" value="${(camCfg.distance_range && camCfg.distance_range[1]) ?? 11.0}" style="width:50%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
            </div>
          </div>
          <div>
            <label style="display:block; margin-bottom:0.25rem; font-weight:600;">候选焦距 (逗号分隔 mm)</label>
            <input type="text" id="input-focal" value="${(camCfg.focal_lengths || [24, 35, 50, 85]).join(', ')}" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;" />
          </div>
        </div>

        <div style="margin-top:1rem; display:flex; gap:1rem;">
          <button class="btn" id="save-btn" style="flex:1; justify-content:center; padding:0.75rem;">💾 保存配置</button>
          <button class="btn btn-secondary" id="cancel-btn-2" style="padding:0.75rem;">取消</button>
        </div>
      </div>
    </main>
  `;

  container.querySelector('#cancel-btn').onclick = onCancel;
  container.querySelector('#cancel-btn-2').onclick = onCancel;

  container.querySelector('#save-btn').onclick = async () => {
    try {
      const targetId = isNew ? container.querySelector('#input-id').value.trim() : packId;
      if (!targetId) return showToast('请输入有效的图包 ID', 'warning');

      const name = container.querySelector('#input-name').value.trim();
      if (!name) return showToast('请输入图包名称', 'warning');

      const description = container.querySelector('#input-desc').value.trim();
      const count = parseInt(container.querySelector('#input-count').value) || 30;
      const mode = container.querySelector('#select-mode').value;

      const pitchMin = parseFloat(container.querySelector('#input-pitch-min').value);
      const pitchMax = parseFloat(container.querySelector('#input-pitch-max').value);
      const yawMin = parseFloat(container.querySelector('#input-yaw-min').value);
      const yawMax = parseFloat(container.querySelector('#input-yaw-max').value);
      const distMin = parseFloat(container.querySelector('#input-dist-min').value);
      const distMax = parseFloat(container.querySelector('#input-dist-max').value);
      
      const focalStr = container.querySelector('#input-focal').value;
      const focalLengths = focalStr.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));

      const updatedPackData = {
        version: packData.version || '1.0',
        id: targetId,
        name,
        description,
        author: packData.author || 'RenderRef User',
        render_config: {
          count,
          resolution: [800, 800],
          style: {
            mode,
            background: 'SOLID_WHITE'
          },
          camera_constraints: {
            pitch_range: [pitchMin, pitchMax],
            yaw_range: [yawMin, yawMax],
            roll_range: [-15, 15],
            distance_range: [distMin, distMax],
            focal_lengths: focalLengths.length > 0 ? focalLengths : [50]
          }
        }
      };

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
  };
}
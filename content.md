我已经为你规划了新增“图包删除”、“图片删除”、“图包配置修改”以及“新建图包”功能的实现方案。

## [WIP] feat: 为后端与前端增加图包 CRUD 与配置管理功能

### 用户需求
用户需要对练习图包实现更完善的生命周期管理，具体功能包括：
1. **删除功能**：支持删除整个图包，以及单独清除图包中已生成的渲染图片。
2. **配置功能**：支持编辑已有图包的渲染配置参数（如张数、分辨率、角度范围等）。保存修改时，若图包已存在渲染图片，系统应弹窗询问用户是否同步清空现有的图片。
3. **新建功能**：支持新建一个空白图包并自动进入其配置页面。

### 评论
这些功能补全了 RenderRef 从创建、配置、渲染到维护清理的完整业务闭环。配置变更与已渲染数据的联动清理提示能有效防止旧渲染图与新配置产生参数冲突，提高了软件的易用性与一致性。

### 目标
1. **后端 API 扩展 (`backend/pack_manager.py` & `backend/main.py`)**：
   - 提供删除图包 API：`DELETE /api/packs/{pack_id}`
   - 提供清除现存渲染图片 API：`DELETE /api/packs/{pack_id}/rendered`
   - 提供新建图包 API：`POST /api/packs`
   - 提供更新图包配置 API：`PUT /api/packs/{pack_id}`（支持 query 参数 `clear_rendered=true/false`）
2. **前端 API 模块对接 (`frontend/src/api.js`)**：
   - 增加 `deletePack`、`clearPackImages`、`createPack` 和 `updatePack` 异步请求函数。
3. **前端界面与交互升级**：
   - **大厅视图 (`frontend/src/views/hub.js`)**：增加“新建图包”按钮，并在卡片上添加“编辑配置”、“清除图片”和“删除图包”的操作按钮。
   - **新建/配置编辑视图 (`frontend/src/views/pack_editor.js`)**：创建全新的配置编辑页面，支持修改基本信息与 `render_config` 参数。保存时包含“是否清理已生成图片”的交互逻辑。
   - **主控制器 (`frontend/src/main.js`)**：集成 `pack_editor` 视图路由跳转逻辑。

### 基本原理
1. 在后端 `pack_manager.py` 中利用 `shutil.rmtree` 处理文件和目录安全清理；
2. 在前端新增专用的 `pack_editor.js` 视图组件，统一承担“新建”和“编辑配置”的表单渲染与校验；
3. 编辑图包保存时，前端判断 `pack.is_rendered`，若为 true 则触发 `confirm()` 对话框，根据用户回答在 API 请求中带上 `clear_rendered` 标志，使后端原子化地完成配置写入与旧渲染图清理。

### 标签
#intent/build #flow/ready #priority/high #comp/engine #comp/cli #comp/interfaces #scope/core #scope/ux #ai/instruct #task/domain/management #task/object/pack-crud #task/action/feature #task/state/begin

---

### Script

#### Acts 1: 后端扩展图包 CRUD 核心逻辑 (`backend/pack_manager.py`)

增加删除图包、清理渲染图、新建图包和更新图包配置的底层逻辑函数。

~~~~~act
patch_file
backend/pack_manager.py
~~~~~
~~~~~python.old
def import_pack_file(file_path: Path) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    if file_path.suffix == ".json":
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        pack_id = sanitize_pack_id(data.get("id", ""))
        target_dir = packs_dir / pack_id
        target_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy(file_path, target_dir / "pack.json")
        return data
    elif file_path.suffix in [".zip", ".rrpack"]:
        with zipfile.ZipFile(file_path, "r") as zip_ref:
            safe_extract_zip(zip_ref, packs_dir)
        return {"status": "success"}
    else:
        raise ValueError("Unsupported format")
~~~~~
~~~~~python.new
def import_pack_file(file_path: Path) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    if file_path.suffix == ".json":
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        pack_id = sanitize_pack_id(data.get("id", ""))
        target_dir = packs_dir / pack_id
        target_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy(file_path, target_dir / "pack.json")
        return data
    elif file_path.suffix in [".zip", ".rrpack"]:
        with zipfile.ZipFile(file_path, "r") as zip_ref:
            safe_extract_zip(zip_ref, packs_dir)
        return {"status": "success"}
    else:
        raise ValueError("Unsupported format")


def delete_pack(pack_id: str) -> bool:
    packs_dir = get_packs_dir()
    target_dir = packs_dir / sanitize_pack_id(pack_id)
    if target_dir.exists() and target_dir.is_dir():
        shutil.rmtree(target_dir)
        return True
    return False


def clear_pack_rendered(pack_id: str) -> bool:
    packs_dir = get_packs_dir()
    images_dir = packs_dir / sanitize_pack_id(pack_id) / "images"
    if images_dir.exists() and images_dir.is_dir():
        shutil.rmtree(images_dir)
        return True
    return False


def create_pack(data: dict) -> Dict[str, Any]:
    pack_id = sanitize_pack_id(data.get("id", ""))
    packs_dir = get_packs_dir()
    target_dir = packs_dir / pack_id
    if target_dir.exists():
        raise ValueError(f"ID '{pack_id}' 的图包已存在")

    target_dir.mkdir(parents=True, exist_ok=True)
    config_path = target_dir / "pack.json"

    default_pack = {
        "version": "1.0",
        "id": pack_id,
        "name": data.get("name", "新练习图包"),
        "description": data.get("description", "请输入图包描述"),
        "author": data.get("author", "RenderRef User"),
        "render_config": data.get("render_config", {
            "count": 30,
            "resolution": [800, 800],
            "style": {
                "mode": "SIMPLE_MATCAP",
                "background": "SOLID_WHITE"
            },
            "camera_constraints": {
                "pitch_range": [-45, 45],
                "yaw_range": [0, 360],
                "roll_range": [-15, 15],
                "distance_range": [4.0, 11.0],
                "focal_lengths": [24, 35, 50, 85]
            }
        })
    }
    with open(config_path, "w", encoding="utf-8") as f:
        json.dump(default_pack, f, indent=2, ensure_ascii=False)
    return default_pack


def update_pack(pack_id: str, data: dict, clear_rendered: bool = False) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    target_dir = packs_dir / sanitize_pack_id(pack_id)
    config_path = target_dir / "pack.json"
    if not config_path.exists():
        raise ValueError(f"未找到 ID 为 '{pack_id}' 的图包")

    with open(config_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    if clear_rendered:
        clear_pack_rendered(pack_id)

    return data
~~~~~

#### Acts 2: 增加后端 REST API 接口 (`backend/main.py`)

增加图包的删除、重置图片、新建和修改配置对应的 FastAPI 路由。

~~~~~act
patch_file
backend/main.py
~~~~~
~~~~~python.old
@app.get("/api/packs/{pack_id}/export")
async def export_pack(
~~~~~
~~~~~python.new
@app.delete("/api/packs/{pack_id}")
async def delete_pack_endpoint(pack_id: str):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="该图包正在渲染中，无法删除")
    success = pack_manager.delete_pack(pack_id)
    if not success:
        raise HTTPException(status_code=404, detail="未找到要删除的图包")
    return {"status": "ok"}


@app.delete("/api/packs/{pack_id}/rendered")
async def delete_pack_rendered_endpoint(pack_id: str):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="该图包正在渲染中，无法清空图片")
    success = pack_manager.clear_pack_rendered(pack_id)
    return {"status": "ok", "cleared": success}


@app.post("/api/packs")
async def create_pack_endpoint(data: dict):
    try:
        res = pack_manager.create_pack(data)
        return {"status": "ok", "data": res}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/packs/{pack_id}")
async def update_pack_endpoint(pack_id: str, data: dict, clear_rendered: bool = False):
    if pack_id in active_tasks:
        raise HTTPException(status_code=400, detail="该图包正在渲染中，无法修改配置")
    try:
        res = pack_manager.update_pack(pack_id, data, clear_rendered=clear_rendered)
        return {"status": "ok", "data": res}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/packs/{pack_id}/export")
async def export_pack(
~~~~~

#### Acts 3: 前端 API 客户端扩展 (`frontend/src/api.js`)

在前端 API 客户端中集成对 CRUD 接口的封装。

~~~~~act
patch_file
frontend/src/api.js
~~~~~
~~~~~javascript.old
export function getExportUrl(packId, mode = 'config') {
  return `/api/packs/${packId}/export?mode=${mode}`;
}
~~~~~
~~~~~javascript.new
export function getExportUrl(packId, mode = 'config') {
  return `/api/packs/${packId}/export?mode=${mode}`;
}

export async function deletePack(packId) {
  const res = await fetch(`/api/packs/${packId}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '删除图包失败');
  }
  return res.json();
}

export async function clearPackImages(packId) {
  const res = await fetch(`/api/packs/${packId}/rendered`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '清除图片失败');
  }
  return res.json();
}

export async function createPack(packData) {
  const res = await fetch('/api/packs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '创建图包失败');
  }
  return res.json();
}

export async function updatePack(packId, packData, clearRendered = false) {
  const res = await fetch(`/api/packs/${packId}?clear_rendered=${clearRendered}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '修改配置失败');
  }
  return res.json();
}
~~~~~

#### Acts 4: 创建图包新建与配置编辑视图 (`frontend/src/src/views/pack_editor.js`)

新建 `frontend/src/views/pack_editor.js` 文件，提供可视化配置编辑界面。

~~~~~act
write_file
frontend/src/views/pack_editor.js
~~~~~
~~~~~javascript
import { createPack, updatePack, getPacks } from '../api.js';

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
      alert('加载图包配置失败: ' + e.message);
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
      if (!targetId) return alert('请输入有效的图包 ID');

      const name = container.querySelector('#input-name').value.trim();
      if (!name) return alert('请输入图包名称');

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
  };
}
~~~~~

#### Acts 5: 优化大厅视图添加按键与交互 (`frontend/src/views/hub.js`)

在大厅视图顶部添加“➕ 新建图包”按键，并在卡片上添加“⚙️ 配置图包”、“🧹 清除图片”与“🗑️ 删除图包”按钮。

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
export function renderHub(container, onStartConfig, onOpenProgress) {
  container.innerHTML = `
    <header class="app-header">
      <div class="app-title">RenderRef</div>
      <label class="btn btn-secondary">
        📥 导入图包
        <input type="file" id="import-input" accept=".json,.zip,.rrpack" style="display:none" />
      </label>
    </header>
~~~~~
~~~~~javascript.new
import { deletePack, clearPackImages } from '../api.js';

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
~~~~~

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
            <button class="btn btn-secondary export-cfg-btn" data-id="${pack.id}">导出配置</button>
            ${pack.is_rendered ? `
              <button class="btn btn-secondary export-full-btn" data-id="${pack.id}">导出完整包</button>
            ` : ''}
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
            ${pack.is_rendered ? `
              <button class="btn btn-secondary clear-img-btn" data-id="${pack.id}">🧹 清除图片</button>
              <button class="btn btn-secondary export-full-btn" data-id="${pack.id}">导出完整包</button>
            ` : ''}
            <button class="btn btn-secondary export-cfg-btn" data-id="${pack.id}">导出配置</button>
            <button class="btn btn-secondary del-pack-btn" data-id="${pack.id}" style="color:#ef4444; border-color:#ef4444;">🗑️ 删除</button>
          </div>
~~~~~

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript.old
      packGrid.querySelectorAll('.export-full-btn').forEach(btn => {
        btn.onclick = () => window.location.href = getExportUrl(btn.dataset.id, 'full');
      });

    } catch (e) {
      packGrid.innerHTML = `<p style="color:red">加载图包失败: ${e.message}</p>`;
    }
  }
~~~~~
~~~~~javascript.new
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

    } catch (e) {
      packGrid.innerHTML = `<p style="color:red">加载图包失败: ${e.message}</p>`;
    }
  }

  container.querySelector('#create-pack-btn').onclick = onCreateNewPack;
~~~~~

#### Acts 6: 更新路由分发与控制器逻辑 (`frontend/src/main.js`)

在主入口 `frontend/src/main.js` 中挂载 `pack_editor` 状态。

~~~~~act
patch_file
frontend/src/main.js
~~~~~
~~~~~javascript.old
import { renderHub } from './views/hub.js';
import { renderConfig } from './views/config.js';
import { renderPractice } from './views/practice.js';

const app = document.querySelector('#app');

let currentView = 'hub';
let selectedPackId = null;
let hubController = null;
~~~~~
~~~~~javascript.new
import { renderHub } from './views/hub.js';
import { renderConfig } from './views/config.js';
import { renderPractice } from './views/practice.js';
import { renderPackEditor } from './views/pack_editor.js';

const app = document.querySelector('#app');

let currentView = 'hub';
let selectedPackId = null;
let hubController = null;
~~~~~

~~~~~act
patch_file
frontend/src/main.js
~~~~~
~~~~~javascript.old
  if (currentView === 'hub') {
    hubController = renderHub(
      app,
      (packId) => {
        selectedPackId = packId;
        currentView = 'config';
        router();
      },
      (packId) => {
        modal.style.display = 'flex';
      }
    );
  } else if (currentView === 'config') {
~~~~~
~~~~~javascript.new
  if (currentView === 'hub') {
    hubController = renderHub(
      app,
      (packId) => {
        selectedPackId = packId;
        currentView = 'config';
        router();
      },
      (packId) => {
        modal.style.display = 'flex';
      },
      () => {
        selectedPackId = null;
        currentView = 'edit_pack';
        router();
      },
      (packId) => {
        selectedPackId = packId;
        currentView = 'edit_pack';
        router();
      }
    );
  } else if (currentView === 'edit_pack') {
    renderPackEditor(
      app,
      selectedPackId,
      (packId) => {
        currentView = 'hub';
        router();
      },
      () => {
        currentView = 'hub';
        router();
      }
    );
  } else if (currentView === 'config') {
~~~~~

### 下一步建议
1. **测试与验证**：可以启动后端服务并进入前端页面，测试新建一个图包、编辑配置并验证修改后的参数是否生效，以及测试清除已生成的渲染图片和整体图包删除功能。
2. **更多 Blender 场景支持**：当前默认生成的 `render_config` 适用于基础立体模型渲染，后续可支持在新建图包时提供选择不同几何体或导入自定义 `.blend` 模板的功能。

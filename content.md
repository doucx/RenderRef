收到！我们将全面构建前端界面，完成阶段三的所有目标。这包括：

1. **`frontend/src/api.js`**：封装后端 REST API 与 WebSocket 连接。
2. **`frontend/src/style.css`**：专为画画练习设计的极简暗黑风格 UI 样式。
3. **`frontend/src/views/hub.js`**：图包大厅，支持展示卡片、导入/导出图包及渲染进度弹窗。
4. **`frontend/src/views/config.js`**：速写练习设置，支持时间间隔（15s, 30s, 60s, 120s）与播放顺序设置。
5. **`frontend/src/views/practice.js`**：Line of Action 风格练习视图，包含倒计时进度条、悬浮信息面板、快捷键控制（`Space`, `←`, `→`, `Esc`）。
6. **`frontend/src/main.js`**：应用总控路由与视图调度。

## [WIP] feat: 实现前端单页应用 (SPA) 与 Line of Action 风格练习器

### 用户需求

按照 RenderRef v0.1 白皮书第 5 节规范，实现全套前端 UI。包含图包管理大厅 (Pack Hub)、练习参数配置 (Session Config) 和高效率速写练习界面 (Practice Session)，并提供全套强制快捷键响应。

### 评论

前端速写练习体验的核心是“零阻塞”与“极简沉浸感”。无缝的动画过渡、顶部全宽倒计时、悬浮角度标签（Info Badge）以及完全不打扰绘画体验的键盘快捷键（空格暂停、右键跳过、Esc退出），能帮助练习者完全沉浸在空间几何透视速写中。

### 目标

1. 编写 `frontend/src/api.js` 实现 REST 与 WS 通信。
2. 编写 `frontend/src/style.css` 提供暗黑主题样式与浮动控制栏效果。
3. 实现 `frontend/src/views/hub.js`（图包大厅、卡片管理、渲染弹窗）。
4. 实现 `frontend/src/views/config.js`（练习时长与乱序设置）。
5. 实现 `frontend/src/views/practice.js`（图片循环展示、实时计时器、键盘监听）。
6. 更新 `frontend/src/main.js` 串联整套应用工作流。

### 基本原理

采用无依赖的原生 ES Modules 架构，以简单高效的视图切换器（State-based Router）驱动三大页面。监听全局 `keydown` 事件捕获速写快捷键，并通过 `requestAnimationFrame` 驱动平滑的倒计时进度条更新。

### 标签

#intent/build #flow/ready #priority/high #comp/cli #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/frontend-app #task/action/implementation #task/state/continue #task/status/active

---

### Script

#### Acts 1: 实现 API 客户端库 (`frontend/src/api.js`)

~~~~~act
write_file
frontend/src/api.js
~~~~~
~~~~~javascript
export async function getPacks() {
  const res = await fetch('/api/packs');
  if (!res.ok) throw new Error('Failed to fetch packs');
  return res.json();
}

export async function generatePack(packId) {
  const res = await fetch(`/api/packs/${packId}/generate`, { method: 'POST' });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'Failed to start generation');
  }
  return res.json();
}

export async function importPack(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/packs/import', {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to import pack');
  return res.json();
}

export function getExportUrl(packId, mode = 'config') {
  return `/api/packs/${packId}/export?mode=${mode}`;
}

export async function getPackImageData(packId) {
  const res = await fetch(`/packs/${packId}/images/data.json`);
  if (!res.ok) throw new Error('Failed to load image metadata');
  return res.json();
}

export function subscribeProgress(onMessage) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/api/ws/progress`;
  const socket = new WebSocket(wsUrl);

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (e) {
      console.error('WS parse error', e);
    }
  };

  return socket;
}
~~~~~

#### Acts 2: 实现暗黑模式样式系统 (`frontend/src/style.css`)

~~~~~act
write_file
frontend/src/style.css
~~~~~
~~~~~css
:root {
  --bg-color: #121214;
  --surface-color: #1e1e22;
  --surface-hover: #2a2a30;
  --primary-color: #6366f1;
  --primary-hover: #4f46e5;
  --text-main: #f3f4f6;
  --text-muted: #9ca3af;
  --border-color: #374151;
  --accent-green: #10b981;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

body {
  background-color: var(--bg-color);
  color: var(--text-main);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

#app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* Header */
.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 2rem;
  background-color: var(--surface-color);
  border-bottom: 1px solid var(--border-color);
}

.app-title {
  font-size: 1.5rem;
  font-weight: 700;
  background: linear-gradient(135deg, #818cf8, #c084fc);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.btn {
  background-color: var(--primary-color);
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 0.375rem;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.btn:hover {
  background-color: var(--primary-hover);
}

.btn-secondary {
  background-color: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-main);
}

.btn-secondary:hover {
  background-color: var(--surface-hover);
}

/* Pack Hub */
.hub-container {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}

.pack-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.5rem;
  margin-top: 1.5rem;
}

.pack-card {
  background-color: var(--surface-color);
  border: 1px solid var(--border-color);
  border-radius: 0.75rem;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: transform 0.2s, border-color 0.2s;
}

.pack-card:hover {
  transform: translateY(-2px);
  border-color: var(--primary-color);
}

.pack-title {
  font-size: 1.25rem;
  margin-bottom: 0.5rem;
}

.pack-desc {
  color: var(--text-muted);
  font-size: 0.875rem;
  margin-bottom: 1rem;
  line-height: 1.4;
}

.pack-meta {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
  align-items: center;
}

.badge {
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.badge-green {
  background-color: rgba(16, 185, 129, 0.15);
  color: var(--accent-green);
}

.badge-yellow {
  background-color: rgba(245, 158, 11, 0.15);
  color: #f59e0b;
}

.pack-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

/* Practice View */
.practice-container {
  position: fixed;
  inset: 0;
  background-color: #000;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  z-index: 100;
  user-select: none;
}

.timer-bar-container {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 6px;
  background-color: rgba(255, 255, 255, 0.1);
}

.timer-bar-fill {
  height: 100%;
  background-color: var(--primary-color);
  width: 100%;
  transition: width 0.1s linear;
}

.image-frame {
  max-width: 90vw;
  max-height: 85vh;
  display: flex;
  justify-content: center;
  align-items: center;
}

.image-frame img {
  max-width: 100%;
  max-height: 85vh;
  object-fit: contain;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
}

.info-badge {
  position: absolute;
  bottom: 2rem;
  left: 2rem;
  background: rgba(30, 30, 34, 0.85);
  backdrop-filter: blur(8px);
  padding: 0.75rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid var(--border-color);
  font-family: monospace;
  font-size: 0.875rem;
  display: flex;
  gap: 1rem;
}

.control-bar {
  position: absolute;
  bottom: 2rem;
  background: rgba(30, 30, 34, 0.85);
  backdrop-filter: blur(8px);
  padding: 0.5rem 1rem;
  border-radius: 2rem;
  border: 1px solid var(--border-color);
  display: flex;
  gap: 1rem;
  align-items: center;
}

/* Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.7);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 200;
}

.modal-content {
  background: var(--surface-color);
  border: 1px solid var(--border-color);
  padding: 2rem;
  border-radius: 0.75rem;
  width: 400px;
  max-width: 90%;
}

.progress-bar {
  height: 10px;
  background: var(--border-color);
  border-radius: 5px;
  overflow: hidden;
  margin: 1rem 0;
}

.progress-fill {
  height: 100%;
  background: var(--primary-color);
  width: 0%;
  transition: width 0.3s ease;
}
~~~~~

#### Acts 3: 实现图包大厅视图 (`frontend/src/views/hub.js`)

~~~~~act
write_file
frontend/src/views/hub.js
~~~~~
~~~~~javascript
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
~~~~~

#### Acts 4: 实现练习设置视图 (`frontend/src/views/config.js`)

~~~~~act
write_file
frontend/src/views/config.js
~~~~~
~~~~~javascript
export function renderConfig(container, packId, onStartSession, onBack) {
  container.innerHTML = `
    <header class="app-header">
      <button class="btn btn-secondary" id="back-btn">← 返回大厅</button>
      <div class="app-title">练习参数设置</div>
      <div></div>
    </header>
    <main class="hub-container" style="max-width: 600px;">
      <div class="pack-card">
        <h3 style="margin-bottom: 1.5rem;">⚙️ 配置选项 (${packId})</h3>
        
        <div style="margin-bottom: 1.5rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">单张展示时长</label>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;" id="time-options">
            <button class="btn btn-secondary time-btn" data-val="15">15秒</button>
            <button class="btn time-btn" data-val="30">30秒</button>
            <button class="btn btn-secondary time-btn" data-val="60">60秒</button>
            <button class="btn btn-secondary time-btn" data-val="120">120秒</button>
          </div>
        </div>

        <div style="margin-bottom: 2rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">播放顺序</label>
          <select id="order-select" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;">
            <option value="shuffle">🎲 随机打乱 (Shuffle)</option>
            <option value="sequential">➡️ 顺序播放 (Sequential)</option>
          </select>
        </div>

        <button class="btn" id="start-session-btn" style="width:100%; justify-content:center; padding:0.75rem;">进入练习</button>
      </div>
    </main>
  `;

  let selectedTime = 30;

  const timeBtns = container.querySelectorAll('.time-btn');
  timeBtns.forEach(btn => {
    btn.onclick = () => {
      timeBtns.forEach(b => {
        b.classList.remove('btn');
        b.classList.add('btn-secondary');
      });
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn');
      selectedTime = parseInt(btn.dataset.val);
    };
  });

  container.querySelector('#back-btn').onclick = onBack;
  container.querySelector('#start-session-btn').onclick = () => {
    const order = container.querySelector('#order-select').value;
    onStartSession({ duration: selectedTime, order });
  };
}
~~~~~

#### Acts 5: 实现速写练习视图与快捷键支持 (`frontend/src/views/practice.js`)

包含核心练习 UI、`requestAnimationFrame` 定时器与强制快捷键体系（Space, ArrowLeft, ArrowRight, Escape）。

~~~~~act
write_file
frontend/src/views/practice.js
~~~~~
~~~~~javascript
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

  container.innerHTML = `
    <div class="practice-container">
      <div class="timer-bar-container">
        <div class="timer-bar-fill" id="timer-fill"></div>
      </div>
      <div class="image-frame">
        <img id="practice-img" src="" alt="reference" />
      </div>
      <div class="info-badge" id="info-badge">
        Loading...
      </div>
      <div class="control-bar">
        <button class="btn btn-secondary" id="prev-btn">⏮️ (←)</button>
        <button class="btn" id="pause-btn">⏸️ 暂停 (Space)</button>
        <button class="btn btn-secondary" id="next-btn">⏭️ (→)</button>
        <button class="btn btn-secondary" id="exit-btn">❌ (Esc)</button>
      </div>
    </div>
  `;

  const imgEl = container.querySelector('#practice-img');
  const timerFill = container.querySelector('#timer-fill');
  const infoBadge = container.querySelector('#info-badge');
  const pauseBtn = container.querySelector('#pause-btn');

  let currentIndex = 0;
  let isPaused = false;
  let startTime = Date.now();
  let pausedTimeLeft = settings.duration * 1000;
  let animFrameId = null;

  function showImage(index) {
    if (index < 0) index = images.length - 1;
    if (index >= images.length) index = 0;
    currentIndex = index;

    const item = images[currentIndex];
    imgEl.src = `/packs/${packId}/images/${item.filename}`;
    infoBadge.innerHTML = `
      <span>Pitch: ${item.pitch}°</span>
      <span>Yaw: ${item.yaw}°</span>
      <span>Roll: ${item.roll}°</span>
      <span>焦距: ${item.focal_length}mm</span>
      <span>[${currentIndex + 1}/${images.length}]</span>
    `;

    resetTimer();
  }

  function resetTimer() {
    startTime = Date.now();
    pausedTimeLeft = settings.duration * 1000;
  }

  function tick() {
    if (!isPaused) {
      const elapsed = Date.now() - startTime;
      const remaining = pausedTimeLeft - elapsed;

      if (remaining <= 0) {
        showImage(currentIndex + 1);
        return;
      }

      const pct = (remaining / (settings.duration * 1000)) * 100;
      timerFill.style.width = `${pct}%`;
    }
    animFrameId = requestAnimationFrame(tick);
  }

  function togglePause() {
    isPaused = !isPaused;
    if (isPaused) {
      pausedTimeLeft -= (Date.now() - startTime);
      pauseBtn.textContent = '▶️ 继续 (Space)';
    } else {
      startTime = Date.now();
      pauseBtn.textContent = '⏸️ 暂停 (Space)';
    }
  }

  // 快捷键支持
  function handleKeyDown(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      togglePause();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      showImage(currentIndex + 1);
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      showImage(currentIndex - 1);
    } else if (e.code === 'Escape') {
      e.preventDefault();
      cleanupAndExit();
    }
  }

  function cleanupAndExit() {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
    onExit();
  }

  container.querySelector('#prev-btn').onclick = () => showImage(currentIndex - 1);
  container.querySelector('#next-btn').onclick = () => showImage(currentIndex + 1);
  container.querySelector('#pause-btn').onclick = togglePause;
  container.querySelector('#exit-btn').onclick = cleanupAndExit;

  window.addEventListener('keydown', handleKeyDown);

  showImage(0);
  animFrameId = requestAnimationFrame(tick);
}
~~~~~

#### Acts 6: 实现前端入口路由与进度弹窗 (`frontend/src/main.js`)

~~~~~act
write_file
frontend/src/main.js
~~~~~
~~~~~javascript
import './style.css';
import { subscribeProgress } from './api.js';
import { renderHub } from './views/hub.js';
import { renderConfig } from './views/config.js';
import { renderPractice } from './views/practice.js';

const app = document.querySelector('#app');

let currentView = 'hub';
let selectedPackId = null;
let hubController = null;

// 渲染进度弹窗逻辑
function createProgressModal() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'progress-modal';
  modal.style.display = 'none';
  modal.innerHTML = `
    <div class="modal-content">
      <h3>⚡ 图包渲染中...</h3>
      <p id="progress-status" style="margin-top:0.5rem; color:var(--text-muted)">正在准备 Blender 进程...</p>
      <div class="progress-bar">
        <div class="progress-fill" id="progress-fill"></div>
      </div>
      <p id="progress-pct" style="text-align:right; font-size:0.875rem;">0%</p>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

const modal = createProgressModal();
const statusText = modal.querySelector('#progress-status');
const fillBar = modal.querySelector('#progress-fill');
const pctText = modal.querySelector('#progress-pct');

// 订阅 WebSocket
subscribeProgress((msg) => {
  if (msg.status === 'RENDERING' || msg.status === 'STARTING') {
    modal.style.display = 'flex';
    statusText.textContent = msg.current_file ? `正在渲染: ${msg.current_file}` : '开始启动渲染引擎...';
    fillBar.style.width = `${msg.percentage || 0}%`;
    pctText.textContent = `${msg.percentage || 0}%`;
  } else if (msg.status === 'FINISHED' || msg.status === 'COMPLETED') {
    fillBar.style.width = '100%';
    pctText.textContent = '100%';
    statusText.textContent = '渲染完成！';
    setTimeout(() => {
      modal.style.display = 'none';
      if (hubController) hubController.reload();
    }, 1000);
  } else if (msg.status === 'FAILED' || msg.status === 'ERROR') {
    alert('渲染出错了: ' + (msg.message || '未知错误'));
    modal.style.display = 'none';
  }
});

function router() {
  app.innerHTML = '';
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
    renderConfig(
      app,
      selectedPackId,
      (settings) => {
        renderPractice(app, selectedPackId, settings, () => {
          currentView = 'hub';
          router();
        });
      },
      () => {
        currentView = 'hub';
        router();
      }
    );
  }
}

router();
~~~~~

### 下一步建议

全套 RenderRef 系统的代码已全部编写完成。你现在可以同时启动后端与前端进行完整功能的联调体验：

1. **启动后端服务**：
   ```bash
   uvicorn backend.main:app --reload --port 8000
   ```
2. **启动前端开发服务**：
   ```bash
   cd frontend && npm install && npm run dev
   ```
3. 打开浏览器访问 `http://localhost:3000`：
   - 点击“⚡ 生成图片”，观察后端在后台调用 Blender 渲染，且前端弹窗实时显示进度。
   - 渲染完成后点击“🚀 开始练习”，体验全屏倒计时速写模式及 `Space` / `←` / `→` / `Esc` 全套快捷键。

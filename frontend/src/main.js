import './style.css';
import { subscribeProgress } from './api.js';
import { showToast } from './utils/toast.js';
import { renderHub } from './views/hub.js';
import { renderConfig } from './views/config.js';
import { renderPractice } from './views/practice.js';
import { renderPackEditor } from './views/pack_editor.js';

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
    showToast('渲染出错了: ' + (msg.message || '未知错误'), 'error');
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
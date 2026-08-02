import { getPackImageData } from '../api.js';
import { showToast } from '../utils/toast.js';

export async function renderPractice(container, packId, settings, onExit) {
  let images = [];
  try {
    images = await getPackImageData(packId);
    if (settings.order === 'shuffle') {
      images = [...images].sort(() => Math.random() - 0.5);
    }
    if (settings.count && settings.count > 0 && settings.count < images.length) {
      images = images.slice(0, settings.count);
    }
  } catch (e) {
    showToast('加载练习数据失败: ' + e.message, 'error');
    onExit();
    return;
  }

  const sessionStartTime = Date.now();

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
        <button class="btn btn-secondary" id="mirror-btn">🪞 镜像 (M)</button>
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
  let isMirrored = false;
  let isFinished = false;
  let startTime = Date.now();
  let pausedTimeLeft = settings.duration * 1000;
  let animFrameId = null;

  function toggleMirror() {
    isMirrored = !isMirrored;
    if (isMirrored) {
      imgEl.classList.add('mirrored');
    } else {
      imgEl.classList.remove('mirrored');
    }
  }

  function showNextImage() {
    if (currentIndex >= images.length - 1) {
      showCompletion();
    } else {
      showImage(currentIndex + 1);
    }
  }

  function showImage(index) {
    if (index < 0) index = 0;
    if (index >= images.length) {
      showCompletion();
      return;
    }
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
    if (isFinished) return;

    if (!isPaused) {
      const elapsed = Date.now() - startTime;
      const remaining = pausedTimeLeft - elapsed;

      if (remaining <= 0) {
        showNextImage();
        if (isFinished) return;
      } else {
        const pct = (remaining / (settings.duration * 1000)) * 100;
        timerFill.style.width = `${pct}%`;
      }
    }
    animFrameId = requestAnimationFrame(tick);
  }

  function showCompletion() {
    isFinished = true;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);

    const totalSeconds = Math.round((Date.now() - sessionStartTime) / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    const timeStr = mins > 0 ? `${mins}分${secs}秒` : `${secs}秒`;

    container.innerHTML = `
      <div class="practice-container" style="justify-content:center;">
        <div class="completion-card">
          <h2 style="font-size:2rem; margin-bottom:1rem; text-align:center;">🎉 练习完成！</h2>
          <p style="color:var(--text-muted); text-align:center; margin-bottom:1.5rem;">太棒了！你又完成了一轮透视速写练习。</p>
          <div class="completion-stats">
            <div class="stat-item">
              <div class="stat-value">${images.length}</div>
              <div class="stat-label">完成张数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">${timeStr}</div>
              <div class="stat-label">总计时长</div>
            </div>
          </div>
          <div style="display:flex; gap:1rem; margin-top:2rem;">
            <button class="btn" id="restart-btn" style="flex:1; justify-content:center; padding:0.75rem;">🔄 再练一次</button>
            <button class="btn btn-secondary" id="finish-exit-btn" style="flex:1; justify-content:center; padding:0.75rem;">← 返回大厅</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#restart-btn').onclick = () => {
      renderPractice(container, packId, settings, onExit);
    };
    container.querySelector('#finish-exit-btn').onclick = onExit;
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
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      toggleMirror();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      showNextImage();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      showImage(currentIndex - 1);
    } else if (e.code === 'Escape') {
      e.preventDefault();
      cleanupAndExit();
    }
  }

  function cleanupAndExit() {
    isFinished = true;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
    onExit();
  }

  container.querySelector('#prev-btn').onclick = () => showImage(currentIndex - 1);
  container.querySelector('#next-btn').onclick = showNextImage;
  container.querySelector('#pause-btn').onclick = togglePause;
  container.querySelector('#mirror-btn').onclick = toggleMirror;
  container.querySelector('#exit-btn').onclick = cleanupAndExit;

  window.addEventListener('keydown', handleKeyDown);

  showImage(0);
  animFrameId = requestAnimationFrame(tick);
}
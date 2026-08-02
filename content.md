好的，我们现在开始**第一阶段**的增强。

我将生成一个 Quipu 计划，对前端的 `config.js`、`practice.js` 和 `style.css` 进行代码修改，添加以下功能：
1. **练习数量限制**：在配置页增加 5张 / 10张 / 20张 / 30张 / 全部 的选项，并在练习中对图包列表进行裁切。
2. **水平镜像翻转**：在练习视图中新增“🪞 镜像 (M)”控制按钮及快捷键 <kbd>M</kbd> 触发水平镜像。
3. **会话结算页面**：当完成预设数量的练习后，自动弹出包含总画张数和总耗时统计的结算画面，并提供“再练一次”和“返回大厅”按钮。

## [WIP] feat(frontend): 实现练习数量限制、水平镜像翻转与会话结算画面

### 用户需求
用户要求开始第一阶段的增强功能，包括：
1. 实际练习数量选择（5 / 10 / 20 / 30 / 全部）。
2. 水平镜像翻转功能（界面按钮 + 按键 M 快捷键）。
3. 练习完成后的结算总结页面（展示完成张数、总用时，提供重新开始或退出选项）。

### 评论
这些功能将极大地增强速写训练的成就感和实用性。限制数量能帮助用户设定阶段性练习目标（如“练完10张就休息”），镜像功能是美术训练中检查结构的黄金手段，而结算画面则为练习提供了明确的终止边界。

### 目标
1. 修改 `config.js`：添加“练习数量”按钮组，并将 `imageCount` 传递给速写会话。
2. 修改 `practice.js`：
   - 根据 `imageCount` 截取练习图片数组。
   - 实现水平镜像翻转状态及控制（<kbd>M</kbd> 键与界面按钮）。
   - 实现会话结束判断与结算总结渲染（计算总用时、完成张数、再练一次/返回大厅）。
3. 修改 `style.css`：添加镜像样式 `.mirrored` 与结算页相关 UI 样式。

### 基本原理
- **配置与数据截取**：在 `practice.js` 接收配置后，先进行 Shuffle（如开启），再调用 `slice(0, imageCount)` 限制数组长度。
- **镜像翻转**：通过给 `<img>` 元素切换 `mirrored` CSS 类（使用 `transform: scaleX(-1)`）实现硬件加速的瞬时图像水平镜像。
- **结算状态**：当用户在最后一张图倒计时结束或手动点击下一张时，取消动画帧与键盘监听，切换容器为结算统计界面。

### 标签
#intent/build #flow/ready #priority/high #comp/cli #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/session-config #task/action/implementation #task/state/begin

---

### Script

#### Acts 1: 更新 `config.js` 支持练习数量选择

在练习参数设置页面中增加“练习数量”选择模块。

~~~~~act
patch_file
frontend/src/views/config.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
        <div style="margin-bottom: 1.5rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">单张展示时长</label>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;" id="time-options">
            <button class="btn btn-secondary time-btn" data-val="15">15秒</button>
            <button class="btn time-btn" data-val="30">30秒</button>
            <button class="btn btn-secondary time-btn" data-val="60">60秒</button>
            <button class="btn btn-secondary time-btn" data-val="120">120秒</button>
          </div>
        </div>

        <div style="margin-bottom: 1.5rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">练习数量</label>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;" id="count-options">
            <button class="btn btn-secondary count-btn" data-val="5">5张</button>
            <button class="btn count-btn" data-val="10">10张</button>
            <button class="btn btn-secondary count-btn" data-val="20">20张</button>
            <button class="btn btn-secondary count-btn" data-val="30">30张</button>
            <button class="btn btn-secondary count-btn" data-val="0">全部</button>
          </div>
        </div>

        <div style="margin-bottom: 2rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">播放顺序</label>
          <select id="order-select" style="width:100%; padding:0.5rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem;">
            <option value="shuffle">🎲 随机打乱 (Shuffle)</option>
            <option value="sequential">➡️ 顺序播放 (Sequential)</option>
          </select>
        </div>
~~~~~

~~~~~act
patch_file
frontend/src/views/config.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
  let selectedTime = 30;
  let selectedCount = 10;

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

  const countBtns = container.querySelectorAll('.count-btn');
  countBtns.forEach(btn => {
    btn.onclick = () => {
      countBtns.forEach(b => {
        b.classList.remove('btn');
        b.classList.add('btn-secondary');
      });
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn');
      selectedCount = parseInt(btn.dataset.val);
    };
  });

  container.querySelector('#back-btn').onclick = onBack;
  container.querySelector('#start-session-btn').onclick = () => {
    const order = container.querySelector('#order-select').value;
    onStartSession({ duration: selectedTime, count: selectedCount, order });
  };
~~~~~

#### Acts 2: 更新 `practice.js` 实现切片、水平镜像及结算总结

在速写视图中添加镜像控制、列表裁切和会话结束统计界面。

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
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
~~~~~

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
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
      } else {
        const pct = (remaining / (settings.duration * 1000)) * 100;
        timerFill.style.width = `${pct}%`;
      }
    }
    animFrameId = requestAnimationFrame(tick);
  }
~~~~~
~~~~~js.new
  let currentIndex = 0;
  let isPaused = false;
  let isMirrored = false;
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
    if (!isPaused) {
      const elapsed = Date.now() - startTime;
      const remaining = pausedTimeLeft - elapsed;

      if (remaining <= 0) {
        showNextImage();
      } else {
        const pct = (remaining / (settings.duration * 1000)) * 100;
        timerFill.style.width = `${pct}%`;
      }
    }
    animFrameId = requestAnimationFrame(tick);
  }

  function showCompletion() {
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
~~~~~

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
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
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
    onExit();
  }

  container.querySelector('#prev-btn').onclick = () => showImage(currentIndex - 1);
  container.querySelector('#next-btn').onclick = showNextImage;
  container.querySelector('#pause-btn').onclick = togglePause;
  container.querySelector('#mirror-btn').onclick = toggleMirror;
  container.querySelector('#exit-btn').onclick = cleanupAndExit;
~~~~~

#### Acts 3: 更新 `style.css` 添加镜像与结算卡片样式

添加 `.mirrored` CSS 转换类与结算卡片 `.completion-card` 及其子元素的样式。

~~~~~act
patch_file
frontend/src/style.css
~~~~~
~~~~~css.old
.image-frame img {
  max-width: 100%;
  max-height: 85vh;
  object-fit: contain;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
}
~~~~~
~~~~~css.new
.image-frame img {
  max-width: 100%;
  max-height: 85vh;
  object-fit: contain;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
  transition: transform 0.2s ease;
}

.image-frame img.mirrored {
  transform: scaleX(-1);
}

/* Completion Screen */
.completion-card {
  background: var(--surface-color);
  border: 1px solid var(--border-color);
  padding: 2.5rem;
  border-radius: 1rem;
  width: 440px;
  max-width: 90vw;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
}

.completion-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-top: 1rem;
}

.stat-item {
  background: var(--bg-color);
  border: 1px solid var(--border-color);
  border-radius: 0.5rem;
  padding: 1rem;
  text-align: center;
}

.stat-value {
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--primary-color);
}

.stat-label {
  font-size: 0.875rem;
  color: var(--text-muted);
  margin-top: 0.25rem;
}
~~~~~

### 下一步建议
1. 在前端页面点击“开始练习”并完成预设的练习数量（如 5 张），测试：
   - 图片在画完 5 张后是否正确切换至“🎉 练习完成！”结算页面。
   - 在速写过程中按键盘 <kbd>M</kbd> 键或点击“🪞 镜像”按钮是否能无延迟翻转图像。
   - 点击结算页面的“🔄 再练一次”能否无缝重启本轮会话。
2. 确认第一阶段功能验证无误后，我们可以继续推进**第二阶段**（Class Mode 阶梯课堂热身模式与盲练开关）。

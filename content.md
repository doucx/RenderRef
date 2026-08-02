定位到了问题所在。

在 `frontend/src/views/practice.js` 中，练习视图的计时循环由 `requestAnimationFrame(tick)` 驱动。当完成最后一张图片进入结算阶段时，`tick()` 函数内部同步调用了 `showNextImage()` -> `showCompletion()`。虽然 `showCompletion()` 调用了 `cancelAnimationFrame(animFrameId)`，但当 `showCompletion()` 返回后，`tick()` 函数会继续执行末尾的 `animFrameId = requestAnimationFrame(tick)`，从而重新开启了新的动画帧循环。

这导致每一帧 `tick()` 都会重新触发 `showCompletion()`，并重新计算 `totalSeconds` 渲染到 DOM 上，表现为总计时长在结算页面不断增加。

我们将在 `practice.js` 中引入 `isFinished` 完成状态标识，并在进入结算态或退出练习时将其置为 `true`，同时在 `tick` 循环头部和状态更新处增加中断检查，彻底解决此问题。

## [WIP] fix(frontend): 修复练习完成后结算页面总计时长持续增加的问题

### 错误分析

- **错误现象**: 用户在完成练习进入结算页面（🎉 练习完成！）后，界面上显示的“总计时长”数值依然逐秒递增。
- **原因分析**: 
  1. 在 `frontend/src/views/practice.js` 中，动画帧由 `requestAnimationFrame(tick)` 驱动。
  2. 当最后一张练习图包倒计时结束或手动跳至末尾时，`tick()` 内部触发 `showNextImage()` -> `showCompletion()`。
  3. `showCompletion()` 中虽然执行了 `cancelAnimationFrame(animFrameId)`，但由于该调用发生在 `tick()` 函数体内部，当 `showCompletion()` 执行完毕返回后，`tick()` 依然会继续执行函数末尾的 `animFrameId = requestAnimationFrame(tick)`，再次向系统注册下一帧回调。
  4. 在后续的每一帧中，由于时间消耗依然大于设定时长且已处于末尾，`tick()` 持续重复触发 `showCompletion()`。
  5. 每次 `showCompletion()` 调用均会执行 `Math.round((Date.now() - sessionStartTime) / 1000)` 并更新界面 DOM，导致结算页面的“总计时长”不断变大。

### 用户需求

修复练习结束进入结算画面后总计时长仍会变大（增加）的问题，确保结算画面展示的总计时长固定为练习完成瞬间的准确用时。

### 评论

这是一个典型的帧动画回调与渲染生命周期未彻底隔离引起的 bug。在基于 `requestAnimationFrame` 的前端计时器中，显式维护一个 `isFinished` 标识并在进入结算态后及时终止调度循环，能彻底避免不必要的 DOM 重绘和状态泄露。

### 目标

1. 在 `practice.js` 中引入 `isFinished` 标记变量。
2. 在 `showCompletion()` 及 `cleanupAndExit()` 中将 `isFinished` 设置为 `true`。
3. 在 `tick()` 函数开始处及触发 `showNextImage()` 后加入 `if (isFinished) return;` 保护逻辑，彻底停止动画帧循环。

### 基本原理

通过为练习视图引入明确的生命周期状态标志 `isFinished`，不仅能避免 `tick()` 末尾的 `requestAnimationFrame` 重新订阅，同时也能阻止结算页面展示后继续响应由于事件监听或异步回调引发的不必要更新。

### 标签

#intent/fix #flow/ready #priority/high #comp/ui #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/practice-timer #task/action/fix #task/state/begin

---

### Script

#### Acts 1: 修复 `frontend/src/views/practice.js` 中的动画帧调度逻辑

在 `frontend/src/views/practice.js` 中新增 `isFinished` 状态控制，并在进入完成状态和退出时锁死帧调度。

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
  let currentIndex = 0;
  let isPaused = false;
  let isMirrored = false;
  let startTime = Date.now();
  let pausedTimeLeft = settings.duration * 1000;
  let animFrameId = null;
~~~~~
~~~~~js.new
  let currentIndex = 0;
  let isPaused = false;
  let isMirrored = false;
  let isFinished = false;
  let startTime = Date.now();
  let pausedTimeLeft = settings.duration * 1000;
  let animFrameId = null;
~~~~~

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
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
~~~~~

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
  function showCompletion() {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
~~~~~
~~~~~js.new
  function showCompletion() {
    isFinished = true;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
~~~~~

~~~~~act
patch_file
frontend/src/views/practice.js
~~~~~
~~~~~js.old
  function cleanupAndExit() {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
    onExit();
  }
~~~~~
~~~~~js.new
  function cleanupAndExit() {
    isFinished = true;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    window.removeEventListener('keydown', handleKeyDown);
    onExit();
  }
~~~~~

### 下一步建议

建议对练习逻辑进行验证测试：
1. 运行练习并等待练习正常结束，验证结算页面的“总计时长”是否固定在完成练习瞬间的用时，不再随时间增长。
2. 尝试在最后一张练习倒计时期间按 `Esc` 键或点击退出按钮，验证练习界面是否正常销毁且无内存泄露或后台帧循环。

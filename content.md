好的，我现在为“单张展示时长”和“练习数量”添加自定义数值输入框。

我将生成一个 Quipu 计划，修改 `frontend/src/views/config.js` 文件，在快捷预设按钮旁分别添加自定义输入框，并支持预设按钮与自定义输入的联动响应。

## [WIP] feat(frontend): 为单张展示时长和练习数量添加自定义数值输入

### 用户需求
用户希望在练习参数设置页面中，除了使用预设的数值按钮（如 15s/30s、5张/10张）外，还能自行输入任意单张展示时长（秒）和练习数量（张）。

### 评论
这是一个非常实用且灵活的 UX 增强。不同画师的速写习惯和节奏各不相同（例如有人喜欢 45 秒或 5 分钟的节奏，或希望单次练习 15 张），提供自定义输入框能满足个性化练习需求。

### 目标
1. 在 `config.js` 的“单张展示时长”和“练习数量”区域分别增加一个数字输入框（`input[type=number]`）。
2. 实现按钮与输入框的相互联动：
   - 当点击预设按钮时，清空自定义输入框，并使用按钮对应数值。
   - 当在自定义输入框中填入合法数字时，取消预设按钮的高亮状态，并优先使用自定义数值。

### 基本原理
在 HTML 中增加包含单位后缀的数字输入框，并在 JS 事件处理器中监听 `oninput` 和 `onclick` 事件，维护 `selectedTime` 与 `selectedCount` 的状态转换。

### 标签
#intent/build #flow/ready #priority/medium #comp/cli #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/session-config #task/action/feature-extension #task/state/continue

---

### Script

#### Acts 1: 在 `config.js` 中增加自定义输入框及联动逻辑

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
~~~~~
~~~~~js.new
        <div style="margin-bottom: 1.5rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">单张展示时长</label>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;" id="time-options">
            <button class="btn btn-secondary time-btn" data-val="15">15秒</button>
            <button class="btn time-btn" data-val="30">30秒</button>
            <button class="btn btn-secondary time-btn" data-val="60">60秒</button>
            <button class="btn btn-secondary time-btn" data-val="120">120秒</button>
            <div style="display:inline-flex; align-items:center; gap:0.25rem; margin-left:0.25rem;">
              <input type="number" id="custom-time-input" min="1" max="3600" placeholder="自定义" style="width:75px; padding:0.4rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem; text-align:center;" />
              <span style="font-size:0.875rem; color:var(--text-muted);">秒</span>
            </div>
          </div>
        </div>

        <div style="margin-bottom: 1.5rem;">
          <label style="display:block; margin-bottom: 0.5rem; font-weight:600;">练习数量</label>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;" id="count-options">
            <button class="btn btn-secondary count-btn" data-val="5">5张</button>
            <button class="btn count-btn" data-val="10">10张</button>
            <button class="btn btn-secondary count-btn" data-val="20">20张</button>
            <button class="btn btn-secondary count-btn" data-val="30">30张</button>
            <button class="btn btn-secondary count-btn" data-val="0">全部</button>
            <div style="display:inline-flex; align-items:center; gap:0.25rem; margin-left:0.25rem;">
              <input type="number" id="custom-count-input" min="1" max="999" placeholder="自定义" style="width:75px; padding:0.4rem; background:var(--bg-color); color:white; border:1px solid var(--border-color); border-radius:0.375rem; text-align:center;" />
              <span style="font-size:0.875rem; color:var(--text-muted);">张</span>
            </div>
          </div>
        </div>
~~~~~

~~~~~act
patch_file
frontend/src/views/config.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
  let selectedTime = 30;
  let selectedCount = 10;

  const customTimeInput = container.querySelector('#custom-time-input');
  const customCountInput = container.querySelector('#custom-count-input');

  const timeBtns = container.querySelectorAll('.time-btn');
  timeBtns.forEach(btn => {
    btn.onclick = () => {
      timeBtns.forEach(b => {
        b.classList.remove('btn');
        b.classList.add('btn-secondary');
      });
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn');
      customTimeInput.value = '';
      selectedTime = parseInt(btn.dataset.val);
    };
  });

  customTimeInput.oninput = () => {
    const val = parseInt(customTimeInput.value);
    if (!isNaN(val) && val > 0) {
      timeBtns.forEach(b => {
        b.classList.remove('btn');
        b.classList.add('btn-secondary');
      });
      selectedTime = val;
    }
  };

  const countBtns = container.querySelectorAll('.count-btn');
  countBtns.forEach(btn => {
    btn.onclick = () => {
      countBtns.forEach(b => {
        b.classList.remove('btn');
        b.classList.add('btn-secondary');
      });
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn');
      customCountInput.value = '';
      selectedCount = parseInt(btn.dataset.val);
    };
  });

  customCountInput.oninput = () => {
    const val = parseInt(customCountInput.value);
    if (!isNaN(val) && val >= 0) {
      countBtns.forEach(b => {
        b.classList.remove('btn');
        b.classList.add('btn-secondary');
      });
      selectedCount = val;
    }
  };
~~~~~

### 下一步建议
1. 打开浏览器并在参数设置页面测试自定义输入框：
   - 尝试在“自定义”框中输入 `45` 秒或 `15` 张，观察预设按钮的高亮是否自动解除，且进入练习后倒计时和张数是否生效。
   - 尝试重新点击预设按钮（如 `30秒`），观察自定义输入框是否自动清空并恢复预设。
2. 确认自定义功能正常后，我们可以进入**第二阶段**（Class Mode 课堂/阶梯模式，例如 15s×5张 + 30s×5张 + 120s×2张）。

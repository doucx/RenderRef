你的分析非常精准！问题的根源在于：

在样式表（`style.css`）中，所有的基础按钮样式（如 `padding`, `border-radius`, `display: inline-flex` 等布局和尺寸样式）都绑定在 `.btn` 这个基础类上。而原来的 JS 切换逻辑直接将非高亮按钮的 `btn` 类给**移除**了（`b.classList.remove('btn')`），导致非高亮的按钮失去了所有的基础样式，退化成了默认的、没有内边距的 HTML 小正方形按钮。

正确的做法是：**保留 `.btn` 类作为所有按钮的基础样式不予移除**，仅通过添加或移除 `.btn-secondary` 辅助类来在“高亮紫色背景”与“灰色边框背景”之间切换。

我将生成一个 Quipu 计划来修复这个按钮样式切换逻辑。

## [WIP] fix(frontend): 修复单张展示时长与数量按钮高亮切换时的布局缩水问题

### 错误分析
- **现象**：点击参数设置页面上的某个预设按钮后，其他按钮会突然坍塌成极小的无样式正方形。
- **原因**：JS 联动逻辑中，将未被选中的按钮移除了 `.btn` 类，仅保留 `.btn-secondary`。然而 `.btn-secondary` 仅定义了透明背景色和边框，其基础按钮布局（`padding`, `display`, `border-radius` 等）均由 `.btn` 提供。失去 `.btn` 类导致按钮布局发生坍塌。

### 用户需求
修复前端参数设置页面在点击“单张展示时长”或“练习数量”预设按钮时，其他按钮发生变形和坍塌的问题，使其保持美观整洁的按钮排版。

### 评论
这是一个典型的 CSS 与 JS 类名管理冲突引起的 UI 缺陷。通过保持 `.btn` 基础类名长驻、仅切换 `.btn-secondary` 修饰类名，可以优雅地解决此类问题。

### 目标
1. 修改 `config.js` 中 `timeBtns` 和 `countBtns` 的点击/输入联动逻辑。
2. 确保在任何情况下都不对这些按钮进行 `.classList.remove('btn')` 或 `add('btn')` 操作，仅控制 `.btn-secondary` 的添加与移除。

### 基本原理
- 基础样式类名（如 `.btn`）应当作为元素的长期特征。
- 修饰样式类名（如 `.btn-secondary`）用来覆盖背景色或边框。非选中状态 = 有修饰类；选中高亮状态 = 移除修饰类（回退为紫色背景的主按钮样式）。

### 标签
#intent/fix #flow/ready #priority/high #comp/cli #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/session-config #task/action/bug-fix #task/state/continue

---

### Script

#### Acts 1: 修复 `config.js` 中的按钮类名切换逻辑

通过仅操作 `btn-secondary` 样式类来完成高亮高低态的切换。

~~~~~act
patch_file
frontend/src/views/config.js
~~~~~
~~~~~js.old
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
~~~~~js.new
  const timeBtns = container.querySelectorAll('.time-btn');
  timeBtns.forEach(btn => {
    btn.onclick = () => {
      timeBtns.forEach(b => {
        b.classList.add('btn-secondary');
      });
      btn.classList.remove('btn-secondary');
      customTimeInput.value = '';
      selectedTime = parseInt(btn.dataset.val);
    };
  });

  customTimeInput.oninput = () => {
    const val = parseInt(customTimeInput.value);
    if (!isNaN(val) && val > 0) {
      timeBtns.forEach(b => {
        b.classList.add('btn-secondary');
      });
      selectedTime = val;
    }
  };

  const countBtns = container.querySelectorAll('.count-btn');
  countBtns.forEach(btn => {
    btn.onclick = () => {
      countBtns.forEach(b => {
        b.classList.add('btn-secondary');
      });
      btn.classList.remove('btn-secondary');
      customCountInput.value = '';
      selectedCount = parseInt(btn.dataset.val);
    };
  });

  customCountInput.oninput = () => {
    const val = parseInt(customCountInput.value);
    if (!isNaN(val) && val >= 0) {
      countBtns.forEach(b => {
        b.classList.add('btn-secondary');
      });
      selectedCount = val;
    }
  };
~~~~~

### 下一步建议
1. 刷新配置页面测试：
   - 连续点击“15秒”、“30秒”、“60秒”，确认选中的高亮呈紫色，未选中的各按钮依然保持美观的、带有内边距的药丸状边框按钮样式，不再收缩坍塌。
   - 尝试在自定义输入框输入数值，检查所有预设按钮是否在淡出高亮时保留其按钮轮廓。
2. 修复完毕后，请通知我为您提交该修复。

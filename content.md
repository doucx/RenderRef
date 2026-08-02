## [WIP] feat(frontend): 设置图包卡片背景图与暗黑渐变视觉优化

### 用户需求
用户要求将“练习图包”大厅各个卡片的背景设置为图包的第一张渲染图片，并妥善处理未生成图包等异常情况，解决正方形图片在长方形卡片上的美观度问题。

### 评论
将图包的第一个 3D 渲染成果作为背景图，能极大地提升图包大厅的视觉质感与沉浸感。通过 CSS 变量 + 渐变遮罩技术，既解决了高对比度文字可读性，又完美处理了正方形与长方形的裁切适应。

### 目标
1. 修改 `hub.js`：在渲染卡片时，若 `pack.is_rendered` 为 true，注入 `--bg-url` CSS 变量指向 `/packs/${pack.id}/images/cube_000.png` 并添加 `.has-bg` 类。
2. 修改 `style.css`：为 `.pack-card.has-bg` 制定暗黑渐变叠加、居中裁切及 Hover 提亮效果。

### 基本原理
- 在 JS 中通过 CSS 自定义属性 `--bg-url: url(...)` 动态传递图片路径。
- 在 CSS 中利用多背景特性 `background-image: linear-gradient(...), var(--bg-url)` 叠加遮罩，结合 `background-size: cover` 消除宽高比差异。

### 标签
#intent/build #flow/ready #priority/medium #comp/cli #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/hub-view #task/action/feature-extension #task/state/continue

---

### Script

#### Acts 1: 更新 `hub.js` 动态注入背景图 CSS 变量

在生成图包卡片 HTML 时，针对已生成图片的图包注入 `--bg-url` 自定义属性。

~~~~~act
patch_file
frontend/src/views/hub.js
~~~~~
~~~~~js.old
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
~~~~~
~~~~~js.new
  async function loadPacks() {
    try {
      const packs = await getPacks();
      packGrid.innerHTML = packs.map(pack => {
        const hasBg = pack.is_rendered;
        const bgStyle = hasBg ? `style="--bg-url: url('/packs/${pack.id}/images/cube_000.png');"` : '';
        return `
        <div class="pack-card ${hasBg ? 'has-bg' : ''}" ${bgStyle}>
          <div>
            <div class="pack-title">${pack.name}</div>
            <div class="pack-desc">${pack.description}</div>
            <div class="pack-meta">
              <span class="badge ${pack.is_rendered ? 'badge-green' : 'badge-yellow'}">
                ${pack.is_rendered ? `已生成 (${pack.image_count} 张)` : '未生成'}
              </span>
            </div>
          </div>
`;
      }).join('');
~~~~~

#### Acts 2: 更新 `style.css` 添加暗黑渐变背景与 Hover 视觉效果

配置卡片背景图居中裁切与双重遮罩样式。

~~~~~act
patch_file
frontend/src/style.css
~~~~~
~~~~~css.old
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
~~~~~
~~~~~css.new
.pack-card {
  background-color: var(--surface-color);
  border: 1px solid var(--border-color);
  border-radius: 0.75rem;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: transform 0.25s ease, border-color 0.25s ease, background-image 0.25s ease, box-shadow 0.25s ease;
  position: relative;
  overflow: hidden;
}

.pack-card:hover {
  transform: translateY(-3px);
  border-color: var(--primary-color);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
}

.pack-card.has-bg {
  background-image: linear-gradient(135deg, rgba(18, 18, 20, 0.82) 0%, rgba(30, 30, 34, 0.94) 100%), var(--bg-url);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.05);
}

.pack-card.has-bg:hover {
  background-image: linear-gradient(135deg, rgba(18, 18, 20, 0.65) 0%, rgba(30, 30, 34, 0.88) 100%), var(--bg-url);
  box-shadow: 0 12px 30px -5px rgba(0, 0, 0, 0.6), inset 0 0 0 1px rgba(99, 102, 241, 0.3);
}
~~~~~

### 下一步建议
1. 刷新图包大厅页面：
   - 观察“已生成”的立方体图包（如 `simple-render-cube`）卡片背景是否呈现优雅的暗黑 3D 模型背景。
   - 观察“未生成”图包是否正常保持默认暗色背景无异常。
   - 鼠标悬停在卡片上，体验背景 3D 图片微微提亮与浮起的品质感。
2. 确认样式效果符合要求后，我们可以推进**第二阶段**的阶梯课堂（Class Mode）或透视专项筛选功能。

好的，我将生成对应的 Quipu 计划，通过 CSS 变量和多重渐变背景来优雅地实现已生成图包卡片的视觉背景展示。

## [WIP] feat(frontend): 设置图包卡片背景图与暗黑渐变视觉优化

### 用户需求
用户要求将“练习图包”大厅各个卡片的背景设置为图包的第一张渲染图片，并妥善处理未生成图包等异常情况，解决正方形图片在长方形卡片上的美观度问题。

### 评论
将图包的第一个 3D 渲染成果作为背景图，能极大地提升图包大厅的视觉质感与沉浸感。通过 CSS 变量 + 渐变遮罩技术，既解决了高对比度文字可读性，又完美处理了正方形与长方形的裁切适应。

### 目标
1. 修改 `hub.js`：在渲染卡片时，若 `pack.is_rendered` 为 `true`，注入 `--bg-url` CSS 变量指向 `/packs/${pack.id}/images/cube_000.png` 并添加 `.has-bg` 类。
2. 修改 `style.css`：为 `.pack-card.has-bg` 制定暗黑渐变叠加、居中裁切及 Hover 提亮效果。

### 基本原理
- 在 JS 中通过 CSS 自定义属性 `--bg-url: url(...)` 动态传递图片路径。
- 在 CSS 中利用多背景特性 `background-image: linear-gradient(...), var(--bg-url)` 叠加遮罩，结合 `background-size: cover` 消除宽高比差异。
- 未渲染的卡片保持原有的无背景默认样式，确保优雅降级。

### 标签
#intent/build #flow/ready #priority/medium #comp/cli #concept/ui #scope/ux #ai/instruct #task/domain/ui #task/object/pack-hub #task/action/feature-extension #task/state/continue

---

### Script

#### Acts 1: 更新 `hub.js` 动态注入背景图片路径变量

对已渲染的卡片添加 `.has-bg` 类并设置 CSS 变量 `--bg-url`。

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
          <div class="pack-actions">
            ${pack.is_rendered ? `
              <button class="btn start-btn" data-id="${pack.id}">🚀 开始练习</button>
            ` : `
              <button class="btn gen-btn" data-id="${pack.id}">⚡ 生成图片</button>
            `}
            <button class="btn btn-secondary edit-cfg-btn" data-id="${pack.id}">⚙️ 配置图包</button>
            <div class="dropdown">
              <button class="btn btn-secondary dropdown-toggle" data-id="${pack.id}">•••</button>
              <div class="dropdown-menu">
                <button class="dropdown-item export-cfg-btn" data-id="${pack.id}">⚙️ 导出配置</button>
                ${pack.is_rendered ? `
                  <button class="dropdown-item export-full-btn" data-id="${pack.id}">📦 导出完整包</button>
                  <button class="dropdown-item clear-img-btn" data-id="${pack.id}">🧹 清除图片</button>
                ` : ''}
                <div class="dropdown-divider"></div>
                <button class="dropdown-item danger del-pack-btn" data-id="${pack.id}">🗑️ 删除</button>
              </div>
            </div>
          </div>
        </div>
      `).join('');
~~~~~
~~~~~js.new
  async function loadPacks() {
    try {
      const packs = await getPacks();
      packGrid.innerHTML = packs.map(pack => {
        const bgStyle = pack.is_rendered ? `style="--bg-url: url('/packs/${pack.id}/images/cube_000.png');"` : '';
        const bgClass = pack.is_rendered ? 'has-bg' : '';
        return `
        <div class="pack-card ${bgClass}" ${bgStyle}>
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
            <button class="btn btn-secondary edit-cfg-btn" data-id="${pack.id}">⚙️ 配置图包</button>
            <div class="dropdown">
              <button class="btn btn-secondary dropdown-toggle" data-id="${pack.id}">•••</button>
              <div class="dropdown-menu">
                <button class="dropdown-item export-cfg-btn" data-id="${pack.id}">⚙️ 导出配置</button>
                ${pack.is_rendered ? `
                  <button class="dropdown-item export-full-btn" data-id="${pack.id}">📦 导出完整包</button>
                  <button class="dropdown-item clear-img-btn" data-id="${pack.id}">🧹 清除图片</button>
                ` : ''}
                <div class="dropdown-divider"></div>
                <button class="dropdown-item danger del-pack-btn" data-id="${pack.id}">🗑️ 删除</button>
              </div>
            </div>
          </div>
        </div>
      `;
      }).join('');
~~~~~

#### Acts 2: 更新 `style.css` 添加暗黑渐变与 Cover 居中裁切样式

针对 `.has-bg` 类添加两层渐变遮罩与 Hover 亮暗度过渡效果。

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
  transition: transform 0.2s, border-color 0.2s, background-image 0.3s ease;
}

.pack-card.has-bg {
  background-image: linear-gradient(135deg, rgba(30, 30, 34, 0.92) 20%, rgba(18, 18, 20, 0.75) 100%), var(--bg-url);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

.pack-card.has-bg:hover {
  background-image: linear-gradient(135deg, rgba(30, 30, 34, 0.82) 20%, rgba(18, 18, 20, 0.55) 100%), var(--bg-url);
}
~~~~~

### 下一步建议
- 在浏览器中打开图包大厅 (`/`)，查看已生成图片的卡片（如 `simple-render-cube`）是否展现出优雅的 3D 渲染成果背景。
- 检查悬停 (Hover) 动画效果，确认文字可读性正常且视觉过渡顺滑。

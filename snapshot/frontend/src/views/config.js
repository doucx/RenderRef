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

        <button class="btn" id="start-session-btn" style="width:100%; justify-content:center; padding:0.75rem;">进入练习</button>
      </div>
    </main>
  `;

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
}
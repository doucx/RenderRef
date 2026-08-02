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

export async function deletePack(packId) {
  const res = await fetch(`/api/packs/${packId}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '删除图包失败');
  }
  return res.json();
}

export async function clearPackImages(packId) {
  const res = await fetch(`/api/packs/${packId}/rendered`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '清除图片失败');
  }
  return res.json();
}

export async function createPack(packData) {
  const res = await fetch('/api/packs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '创建图包失败');
  }
  return res.json();
}

export async function updatePack(packId, packData, clearRendered = false) {
  const res = await fetch(`/api/packs/${packId}?clear_rendered=${clearRendered}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packData),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || '修改配置失败');
  }
  return res.json();
}

export async function getPackImageData(packId) {
  const res = await fetch(`/packs/${packId}/images/data.json`);
  if (!res.ok) throw new Error('读取图包元数据失败 (HTTP ' + res.status + ')');
  const contentType = res.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error('未找到该图包的图片数据，请先点击“生成图片”');
  }
  return res.json();
}

export function subscribeProgress(onMessage) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/api/ws/progress`;
  let socket = null;
  let reconnectTimer = null;

  function connect() {
    socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (e) {
        console.error('WS parse error', e);
      }
    };

    socket.onclose = () => {
      reconnectTimer = setTimeout(connect, 3000);
    };

    socket.onerror = () => {
      if (socket) socket.close();
    };
  }

  connect();

  return {
    close: () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket) socket.close();
    }
  };
}
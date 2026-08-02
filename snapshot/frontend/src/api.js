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

export async function getPackImageData(packId) {
  const res = await fetch(`/packs/${packId}/images/data.json`);
  if (!res.ok) throw new Error('Failed to load image metadata');
  return res.json();
}

export function subscribeProgress(onMessage) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/api/ws/progress`;
  const socket = new WebSocket(wsUrl);

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (e) {
      console.error('WS parse error', e);
    }
  };

  return socket;
}
原因非常明确！

这个报错是由于前端 Vite 开发服务器在请求静态图片元数据 `/packs/<id>/images/data.json` 时，反向代理配置中漏掉了 `/packs` 路径代理。这导致请求未转发给后端的 FastAPI（即 `/packs` 静态资源挂载点），而是落在了 Vite 开发服务器上。Vite 触发了 SPA 单页应用的 HTML 回退（Fallback），返回了 `index.html`（内容以 `<!doctype html>` 开头），从而导致 `JSON.parse` 报错。

我将为你修复 `frontend/vite.config.js` 的代理规则，并优化 `frontend/src/api.js` 中的错误响应处理。

## [WIP] fix: 增加 Vite 对 /packs 静态资源目录的代理转发

### 错误分析

**错误原因**：
在点击“开始练习”时，前端调用 `getPackImageData(packId)` 向路径 `/packs/${packId}/images/data.json` 发起请求。
因 `frontend/vite.config.js` 的 `proxy` 仅配置了 `/api`，该静态请求落在了 ViteDevServer 上。由于 Vite 找不到本地 `/packs` 文件，触发了 SPA 路由回退机制并返回了 `index.html` (`<!doctype html>...`)，解析 JSON 时抛出 `Unexpected token '<'` 异常。

**解决方案**：
1. 在 `frontend/vite.config.js` 中新增 `/packs` 代理配置，将其反向代理至后端 `http://127.0.0.1:8000`。
2. 在 `frontend/src/api.js` 中增加 Content-Type 类型的安全校验与友好错误提示。

### 用户需求

修复前端无法加载后端 `/packs` 目录下图片与 `data.json` 元数据的问题。

### 评论

前后端分离架构下，静态文件夹由后端统一托管时，前端开发环境的代理配置必须覆盖所有后端暴露的静态前缀，否则会因路由兜底而引发此类解析问题。

### 目标

1. 更新 `frontend/vite.config.js`，将 `/packs` 的 HTTP 请求转发到后端 8000 端口。
2. 优化 `frontend/src/api.js`，提示未渲染图包时的友好文案。

### 基本原理

通过 `patch_file` 给 `vite.config.js` 的 `proxy` 对象加入 `/packs` 映射，同时在 `api.js` 检查响应头是否为 JSON。

### 标签

#intent/fix #flow/ready #priority/high #comp/build #concept/config #scope/ux #ai/instruct #task/domain/ui #task/object/vite-proxy #task/action/bug-fix #task/state/continue #task/status/active

---

### Script

#### Acts 1: 给 `vite.config.js` 增加 `/packs` 代理配置

~~~~~act
patch_file
frontend/vite.config.js
~~~~~
~~~~~javascript
    proxy: {
      // 代理后端 REST API
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      // 代理后端 WebSocket
      '/api/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true
      }
    }
~~~~~
~~~~~javascript
    proxy: {
      // 代理后端 REST API
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      // 代理静态图包资源
      '/packs': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      },
      // 代理后端 WebSocket
      '/api/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true
      }
    }
~~~~~

#### Acts 2: 优化 `frontend/src/api.js` 中的错误捕获逻辑

~~~~~act
patch_file
frontend/src/api.js
~~~~~
~~~~~javascript
export async function getPackImageData(packId) {
  const res = await fetch(`/packs/${packId}/images/data.json`);
  if (!res.ok) throw new Error('Failed to load image metadata');
  return res.json();
}
~~~~~
~~~~~javascript
export async function getPackImageData(packId) {
  const res = await fetch(`/packs/${packId}/images/data.json`);
  if (!res.ok) throw new Error('读取图包元数据失败 (HTTP ' + res.status + ')');
  const contentType = res.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error('未找到该图包的图片数据，请先点击“生成图片”');
  }
  return res.json();
}
~~~~~

### 下一步建议

修补已完成！

请重启 Vite 开发服务器（在 `frontend` 目录下按 `Ctrl+C` 后重新运行 `npm run dev`），以使新的代理规则生效。确保后端 `uvicorn backend.main:app --port 8000` 也在运行状态。

重新访问 `http://localhost:3000` 后：
1. 若图包尚未生成，先点击“⚡ 生成图片”。
2. 生成完成后，点击“🚀 开始练习”即可顺利加载参考图与元数据，开始透视速写练习！

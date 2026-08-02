import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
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
  }
});
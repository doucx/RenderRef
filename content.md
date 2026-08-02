收到白皮书与技术规范。我将为你生成一个初始化 RenderRef 核心骨架和预设图包配置的计划。

## [WIP] feat: 初始化 RenderRef 项目结构与预设图包配置

### 用户需求

根据 RenderRef v0.1 白皮书，确立项目的基础目录体系，并初始化预设的图包配置文件（`pack.json`）以及前端的基础构建配置文件。

### 评论

这是整个项目启动的奠基性工作。通过预先建立结构清晰、职责分离的代码树，并落实“配置驱动 (Config-Driven)”的核心理念（生成首批 `pack.json`），我们将为后续阶段的渲染器开发、后端服务和前端界面铺平道路。

### 目标

1.  创建符合白皮书第 7 节规范的根目录结构（`packs`, `backend`, `renderer`, `frontend`）。
2.  生成预置的图包配置：`wireframe-cube/pack.json` 和 `simple-render-cube/pack.json`。
3.  初始化前端 Vite 构建框架的基础配置文件（`package.json`, `vite.config.js`, `index.html`）。
4.  为后端和渲染器创建初始的代码桩文件，等待后续逻辑填充。

### 基本原理

使用 `run_command` 批量建立目录树和空文件是最快速、最不易出错的方法。随后，使用 `write_file` 精确写入各模块最核心的初始配置文件。将后端代理配置提前写入 `vite.config.js` 可以为前后端联调做好环境准备。

### 标签

#intent/architect #intent/build #flow/ready #priority/high #comp/build #concept/config #ai/delegate #task/domain/project #task/object/scaffold #task/action/initialization #task/state/begin #task/status/active

---

### Script

#### Acts 1: 构建项目的目录树结构与文件桩

首先，我们将一次性创建所有的核心文件夹以及后端和渲染器的核心文件占位符。

~~~~~act
run_command
~~~~~
~~~~~bash
mkdir -p packs/wireframe-cube/images
mkdir -p packs/simple-render-cube/images
mkdir -p backend renderer
mkdir -p frontend/public frontend/src/views
touch backend/main.py backend/pack_manager.py backend/ws_manager.py
touch renderer/render_worker.py
touch frontend/src/main.js frontend/src/style.css frontend/src/api.js
touch README.md
~~~~~

#### Acts 2: 预设图包 1 - 纯轮廓线立方体配置

写入白皮书中定义的 `wireframe-cube` 图包配置。这属于纯结构练习配置。

~~~~~act
write_file
packs/wireframe-cube/pack.json
~~~~~
~~~~~json
{
  "version": "1.0",
  "id": "wireframe-cube",
  "name": "纯轮廓线立方体",
  "description": "仅保留几何边缘线，无阴影干扰，适合结构透视与灭点练习",
  "author": "RenderRef",
  "render_config": {
    "count": 30,
    "resolution": [800, 800],
    "style": {
      "mode": "WIREFRAME_ONLY",      
      "line_width": 2.0,
      "background": "SOLID_WHITE",   
      "show_hidden_edges": false
    },
    "camera_constraints": {
      "pitch_range": [-45, 45],
      "yaw_range": [0, 360],
      "roll_range": [-15, 15],
      "distance_range": [4.0, 11.0],
      "focal_lengths": [24, 35, 50, 85]
    }
  }
}
~~~~~

#### Acts 3: 预设图包 2 - 简单光影结构配置

写入 `simple-render-cube` 配置，调整其 `style.mode` 为简单的 MatCap 光影，用于体积感练习。

~~~~~act
write_file
packs/simple-render-cube/pack.json
~~~~~
~~~~~json
{
  "version": "1.0",
  "id": "simple-render-cube",
  "name": "简单光影结构立方体",
  "description": "开启 Cavity 腔体阴影和简单明暗，提供清晰的三面关系与体积感",
  "author": "RenderRef",
  "render_config": {
    "count": 30,
    "resolution": [800, 800],
    "style": {
      "mode": "SIMPLE_MATCAP",      
      "background": "SOLID_WHITE"
    },
    "camera_constraints": {
      "pitch_range": [-45, 45],
      "yaw_range": [0, 360],
      "roll_range": [-15, 15],
      "distance_range": [4.0, 11.0],
      "focal_lengths": [24, 35, 50, 85]
    }
  }
}
~~~~~

#### Acts 4: 初始化前端环境

在 `frontend/` 目录下创建基本的 Vite 原生 JS 项目配置和入口 HTML。

~~~~~act
write_file
frontend/package.json
~~~~~
~~~~~json
{
  "name": "renderref-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "devDependencies": {
    "vite": "^5.0.0"
  }
}
~~~~~

~~~~~act
write_file
frontend/vite.config.js
~~~~~
~~~~~javascript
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
      // 代理后端 WebSocket
      '/api/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true
      }
    }
  }
});
~~~~~

~~~~~act
write_file
frontend/index.html
~~~~~
~~~~~html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>RenderRef - 空间透视练习</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
~~~~~

### 下一步建议

目录及配置文件骨架已就位，建议下一步按白皮书制定的路线图进入**阶段一（渲染核验证）**：
- 实现 `renderer/render_worker.py`。我们将编写调用 Blender `bpy` API 的代码，使其能够读取 `pack.json`，在无头模式下生成指定角度与样式的图片，并输出 `data.json` 和进度日志。

## [WIP] feat: 编写 RenderRef 项目根目录 README.md

### 用户需求

为 RenderRef 项目创建一个结构清晰、指引明确的根目录 `README.md`，方便其他开发者或使用者快速理解项目愿景、架构并掌握前后端本地启动及使用方法。

### 评论

一份优秀的 README 是开源和项目交付的“门面”。它应当精炼地涵盖项目简介、技术栈、目录结构、本地启动指南以及核心快捷键说明。

### 目标

编写并写入 `README.md`。

### 基本原理

使用 `write_file` 覆盖根目录下的 `README.md`，提供符合 Markdown 规范的完整文档。

### 标签

#intent/document #flow/ready #priority/medium #comp/docs #concept/config #scope/dx #ai/instruct #task/domain/docs #task/object/readme #task/action/documentation #task/state/continue #task/status/active

---

### Script

#### Acts 1: 写入根目录 `README.md`

~~~~~act
write_file
README.md
~~~~~
~~~~~markdown
# RenderRef 📐✨

**RenderRef** 是一个专为美术创作者和透视练习者设计的**参数化三维参考图生成与速写练习系统**。它结合了 Blender 的 3D 参数化渲染能力与类 *Line of Action* 风格的 Web 端速写练习交互，帮助用户通过大量的立方体角度翻转与透视观察，快速建立空间结构直觉。

---

## 核心特性

- 🚀 **零延迟练习体验**：采用“后台批处理渲染 + 静态图包缓存”架构，前端切换图片瞬时响应，画画练习无卡顿。
- 📦 **配置驱动 (Config-Driven)**：图包属性完全由 `pack.json` 驱动，支持自定义摄像机约束、焦距与渲染风格。
- 🎹 **沉浸式速写练习**：配备倒计时进度条、悬浮角度面板与强大的键盘快捷键控制。
- 🔌 **前后端分离架构**：Python FastAPI 守护进程负责调度无头 Blender 渲染与 WebSocket 进度推送，Vite SPA 提供精美暗黑 UI。

---

## 项目目录结构

```text
RenderRef/
├── packs/                         # 预设与本地图包存储目录
│   ├── wireframe-cube/            # 纯轮廓线立方体预设
│   └── simple-render-cube/        # 简单光影立方体预设
├── backend/                       # Python FastAPI 后端服务
│   ├── main.py                    # 服务器入口与 API 路由
│   ├── pack_manager.py            # 图包读写与解包逻辑
│   └── ws_manager.py              # WebSocket 进度广播器
├── renderer/                      # Blender 渲染核心
│   └── render_worker.py           # Blender 无头批处理渲染脚本
├── frontend/                      # Vite 前端单页应用
│   └── src/
│       ├── main.js                # 入口与 SPA 视图路由
│       ├── style.css              # 暗黑美学 UI 样式
│       ├── api.js                 # HTTP & WebSocket 客户端
│       └── views/                 # Hub, Config, Practice 视图
└── requirements.txt               # 后端 Python 依赖
```

---

## 快速启动指南

### 1. 环境准备
确保您的系统已安装：
- **Python 3.10+**
- **Blender 3.x / 4.x**（并已将其加入系统环境变量 `blender` 命令中）
- **Node.js 16+ / npm**

### 2. 启动后端服务
```bash
# 安装后端依赖
pip install -r requirements.txt

# 启动 FastAPI 服务
uvicorn backend.main:app --reload --port 8000
```

### 3. 启动前端开发服务
```bash
cd frontend
npm install
npm run dev
```
打开浏览器访问 `http://localhost:3000` 即可开始体验！

---

## 练习快捷键指南

在速写练习视图中，您可以使用以下快捷键进行无鼠标操作：

- <kbd>Space</kbd>（空格）：**暂停 / 继续** 倒计时
- <kbd>→</kbd>（右箭头）：**立即跳至下一张** 并重置计时
- <kbd>←</kbd>（左箭头）：**返回上一张**
- <kbd>Esc</kbd>：**退出练习** 返回图包大厅
~~~~~

### 下一步建议

`README.md` 创建完毕。至此 RenderRef 的设计白皮书规范、核心渲染核、FastAPI 服务、前端 SPA 以及项目文档已全部圆满落地！

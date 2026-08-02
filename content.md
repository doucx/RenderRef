## [WIP] fix: 修复渲染背景异常及无头模式下的轮廓线丢失问题

### 错误分析

**错误原因**：
在用户反馈的“只显示一个灰色背景”问题中，根本原因在于 Blender 无头模式（`--background`）的环境上下文限制：
1. **背景变灰**：脚本中配置了 `shading.background_type = 'VIEWPORT'`，但这依赖于真实的 3D 视图窗口 (Viewport)。在无头模式中没有真实的视口对象，Workbench 渲染器未能采纳该参数，从而回退使用了默认的灰色世界环境光。
2. **线条丢失**：`WIREFRAME` 模式生成的线条宽度基于屏幕像素。由于无头模式没有屏幕上下文，且 1px 的黑线在渲染输出与抗锯齿处理时极为脆弱，导致线条变虚乃至消失。

**解决方案**：
1. 弃用视口级别的背景色控制，改为在 `scene.world` 级别强制设定全局环境为纯白色，并设置 `shading.background_type = 'WORLD'`。这在任何模式下均绝对生效。
2. 对于 `WIREFRAME_ONLY` 模式，采用工业级更稳定的做法：保持物体为 `SOLID` 渲染配合无光照（`FLAT`）以呈现纯色，并在立方体上动态添加 `Wireframe Modifier`（线框修改器），将几何边线实体化。这样不仅线条清晰且拥有物理厚度，非常符合马克笔/炭笔速写的质感。

### 用户需求

修复 `renderer/render_worker.py` 在无头模式下渲染 `wireframe-cube` 失败的问题，确保其能输出纯白底、纯黑线且清晰可见的结构图。

### 评论

使用实体线框修改器（Wireframe Modifier）不仅解决了不可见的问题，更极大提升了图片的“美术参考”属性。它使纯结构练习图具备了清晰的体积边缘，使得对灭点的追踪更加直观。

### 目标

修改 `renderer/render_worker.py`，全面革新背景和颜色赋值逻辑，确保 Workbench 在离线状态下的渲染行为具备绝对的确定性。

### 基本原理

通过 `patch_file` 替换 `setup_scene` 函数中原有的着色配置块，统一设置 `world.color` 并在需要时注入 `modifier_add`。

### 标签

#intent/fix #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/blender-worker #task/action/bug-fix #task/state/continue #task/status/active

---

### Script

#### Acts 1: 重构无头渲染管线的材质与背景策略

替换原有的 `VIEWPORT` 依赖代码，采用 `WORLD` 环境和网格线框修改器来确保效果的硬性输出。

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python
    # 4. 配置 Workbench 渲染器
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")

    if mode == "WIREFRAME_ONLY":
        shading.type = 'WIREFRAME'
        shading.wireframe_color_type = 'OBJECT'
        cube.color = (0, 0, 0, 1) # 黑线
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1) # 白底
        # 线条粗细在此模式下由渲染引擎自动调整，也可配合后期合成，此处保持纯粹的几何黑线

    elif mode == "SIMPLE_MATCAP":
        shading.type = 'SOLID'
        shading.light = 'MATCAP'
        shading.show_cavity = True
        shading.cavity_type = 'BOTH'
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1) # 白底

    return camera
~~~~~
~~~~~python
    # 4. 配置 Workbench 渲染器
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")
    
    # 强制将世界环境设为纯白背景，确保无头渲染时不受视口限制
    world = scene.world
    world.use_nodes = False
    world.color = (1, 1, 1)
    shading.background_type = 'WORLD'

    if mode == "WIREFRAME_ONLY":
        # 使用实体化线框保证无头渲染时的清晰度与稳定性
        shading.type = 'SOLID'
        shading.light = 'FLAT'
        shading.color_type = 'OBJECT'
        cube.color = (0, 0, 0, 1)
        
        # 添加线框修改器，赋予线条实体物理厚度
        wire_mod = cube.modifiers.new(name="Wireframe", type='WIREFRAME')
        wire_mod.thickness = 0.03

    elif mode == "SIMPLE_MATCAP":
        shading.type = 'SOLID'
        shading.light = 'MATCAP'
        shading.show_cavity = True
        shading.cavity_type = 'BOTH'

    return camera
~~~~~

### 下一步建议

修补完成。因为这是属于后端的渲染器脚本变更，你不需要重启前端。

请直接在浏览器界面（图包大厅）中：
1. 再次点击“⚡ 生成图片”按钮（这会覆盖旧的图片集）。
2. 生成结束后，点击“🚀 开始练习”。

这一次，你应该能看到完美的黑白高对比度几何透视图，配合 UI 界面，带来极其流畅和沉浸的速写练习体验！

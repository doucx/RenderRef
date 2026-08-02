完全明白！

在 Blender 的 `View3DShading` API 中，背景类型的正确枚举值为 **`'SINGLE'`**（之前代码中使用了不适用的 `'VIEWPORT'`，导致 Blender 降级回退到了默认的主题背景色）。

通过将 `shading.background_type` 修正为 **`'SINGLE'`**，并配合 `shading.background_color = (1, 1, 1)` 及将 World 背景色彩同步设为纯白 `(1, 1, 1)`，就能确保 Workbench 在渲染时将背景彻底填充为绝对纯白 `#FFFFFF`。

我将为你生成修补计划。

## [WIP] fix: 将 Workbench 背景类型修正为 'SINGLE' 以实现纯白背景

### 错误分析

**错误原因**：
`View3DShading.background_type` 的有效枚举值为 `('SINGLE', 'THEME', 'WORLD')`。当设置为非法的 `'VIEWPORT'` 时，Blender 会回退至 Theme（灰色）背景。

**解决方案**：
1. 将 `shading.background_type` 修正为 `'SINGLE'`，激活 `shading.background_color = (1, 1, 1)` 单色背景。
2. 将 `scene.world.color` 显式设为 `(1, 1, 1)` 纯白，确保双重保障。

### 用户需求

将所有图包（纯线框与简单光影模式）的渲染背景调整为绝对纯白 `#FFFFFF`。

### 评论

修正为 `'SINGLE'` 后，Workbench 无头渲染器会无视操作系统与 Blender 主题，直接输出无杂质纯白背景。

### 目标

修改 `renderer/render_worker.py`，将背景类型更新为 `'SINGLE'`。

### 基本原理

通过 `patch_file` 修改 `renderer/render_worker.py` 中 `WIREFRAME_ONLY` 与 `SIMPLE_MATCAP` 模式的背景设置逻辑。

### 标签

#intent/fix #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/blender-worker #task/action/bug-fix #task/state/continue #task/status/active

---

### Script

#### Acts 1: 修正 `renderer/render_worker.py` 的背景类型属性

使用 `patch_file` 将 `background_type` 设置修正为 `'SINGLE'` 并设置场景 World 颜色。

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python
    # 3. 配置 Workbench 渲染器与色彩管理
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    
    # 关键点：强制 View Transform 设为 'Standard'，防止 AgX / Filmic 将纯白 (1,1,1) 压为灰色
    scene.view_settings.view_transform = 'Standard'

    shading = scene.display.shading
~~~~~
~~~~~python
    # 3. 配置 Workbench 渲染器与色彩管理
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    
    # 关键点：强制 View Transform 设为 'Standard'，防止 AgX / Filmic 将纯白 (1,1,1) 压为灰色
    scene.view_settings.view_transform = 'Standard'

    if scene.world:
        scene.world.use_nodes = False
        scene.world.color = (1, 1, 1)

    shading = scene.display.shading
~~~~~

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python
        shading.type = 'SOLID'
        shading.light = 'FLAT'
        shading.color_type = 'OBJECT'
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1)  # 纯白背景 #FFFFFF
~~~~~
~~~~~python
        shading.type = 'SOLID'
        shading.light = 'FLAT'
        shading.color_type = 'OBJECT'
        shading.background_type = 'SINGLE'
        shading.background_color = (1, 1, 1)  # 纯白背景 #FFFFFF
~~~~~

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python
        shading.type = 'SOLID'
        shading.light = 'MATCAP'
        shading.show_cavity = True
        shading.cavity_type = 'BOTH'
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1)
~~~~~
~~~~~python
        shading.type = 'SOLID'
        shading.light = 'MATCAP'
        shading.show_cavity = True
        shading.cavity_type = 'BOTH'
        shading.background_type = 'SINGLE'
        shading.background_color = (1, 1, 1)  # 纯白背景 #FFFFFF
~~~~~

### 下位建议

修补已完成！

请重新触发图包渲染：
可在前端点击“⚡ 生成图片”或重新运行 CLI 命令：
```bash
blender --background --python renderer/render_worker.py -- --config packs/wireframe-cube/pack.json
```

渲染完成后，生成的图片背景将呈现绝对纯白 `#FFFFFF`。

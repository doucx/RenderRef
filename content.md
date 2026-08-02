你的错误定位非常准确。

这是由于 Blender 4.x API 的枚举定义变更所致：在 Workbench 渲染器的线框模式下，`shading.wireframe_color_type` 的有效枚举值为 `('THEME', 'OBJECT', 'RANDOM')`，而 `'SINGLE'` 是实体 (SOLID) 模式下 `color_type` 的选项。

我将为你生成一个修补计划，将颜色类型修正为 `'OBJECT'` 并指定立方体对象的颜色为黑色 `(0, 0, 0, 1)`。

## [WIP] fix: 修正 Blender 4.3 中 wireframe_color_type 枚举错误

### 错误分析

**错误原因**：
在 Blender 4.3.2 无头模式下执行 `renderer/render_worker.py` 时抛出：
`TypeError: bpy_struct: item.attr = val: enum "SINGLE" not found in ('THEME', 'OBJECT', 'RANDOM')`。

根源在于脚本第 42 行错误地将实体模式的颜色枚举 `'SINGLE'` 赋予了 `shading.wireframe_color_type`。

**解决方案**：
1. 将 `shading.wireframe_color_type` 修正为 `'OBJECT'`。
2. 为生成的 `cube` 对象显式设置颜色 `cube.color = (0, 0, 0, 1)`，确保线框以黑色呈现。

### 用户需求

修复 `renderer/render_worker.py` 中的 API 兼容性问题，使渲染脚本能在 Blender 4.3+ 版本下无报错执行批处理渲染。

### 评论

现代 Blender API 对枚举类型的类型检查非常严格。将线框颜色绑定到 Object 级的 `color` 属性是一个更健壮的做法，它能够摆脱系统默认 Theme 主题颜色的约束，确保在不同环境运行都能产出一致的纯黑轮廓线。

### 目标

1. 修正 `renderer/render_worker.py` 中 `WIREFRAME_ONLY` 模式的配置逻辑。
2. 确保修补后的脚本能成功跑通 `blender --background --python renderer/render_worker.py -- --config packs/wireframe-cube/pack.json`。

### 基本原理

通过 `patch_file` 替换 `setup_scene` 中关于 `WIREFRAME_ONLY` 模式的 3 行属性赋值代码，将其替换为将 `wireframe_color_type` 设为 `'OBJECT'` 并给 `cube.color` 赋黑色的逻辑。

### 标签

#intent/fix #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/blender-worker #task/action/bug-fix #task/state/continue #task/status/active

---

### Script

#### Acts 1: 修正 `renderer/render_worker.py` 中的线框颜色属性

使用 `patch_file` 精确替换配置线框颜色类型的代码行。

~~~~~act
patch_file
renderer/render_worker.py
~~~~~
~~~~~python
    if mode == "WIREFRAME_ONLY":
        shading.type = 'WIREFRAME'
        shading.wireframe_color_type = 'SINGLE'
        shading.single_color = (0, 0, 0) # 黑线
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1) # 白底
~~~~~
~~~~~python
    if mode == "WIREFRAME_ONLY":
        shading.type = 'WIREFRAME'
        shading.wireframe_color_type = 'OBJECT'
        cube.color = (0, 0, 0, 1) # 黑线
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1) # 白底
~~~~~

### 下一步建议

修补已完成。你可以重新运行之前的测试命令：

```bash
blender --background --python renderer/render_worker.py -- --config packs/wireframe-cube/pack.json
```

验证是否能顺利生成 30 张 PNG 图片及 `packs/wireframe-cube/images/data.json` 元数据文件。验证成功后，我们将开始构建后端 FastAPI 守护进程。

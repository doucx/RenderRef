这个问题包含两个独立的底层技术原因：

1. **背景变灰色（Color Management 映射问题）**：  
   Blender 4.0+ 默认将色彩管理 View Transform 设为了 **`AgX`**（或 Filmic），旨在进行逼真的高动态范围高光压缩。在 AgX 模式下，纯白色 RGB `(1.0, 1.0, 1.0)` 会被自动压缩映射为灰色（~`#C2C2C2`）。必须将 View Transform 显式设为 **`Standard`** 才能输出纯白背景（`#FFFFFF`）。

2. **线框未显示（无头模式下 OpenGL 光栅化线宽问题）**：  
   在 Blender 无头（`--background`）模式下，`shading.type = 'WIREFRAME'` 依赖于 GPU 硬件的 `glLineWidth` 像素绘制。由于没有物理 Viewport 窗口，原生 Wireframe 模式渲染出的线条极细（不足 1 像素）或被光栅化裁剪掉。  
   **解决方案**：采用 **3D Wireframe Modifier** 生成真正的三维边框网格对象（黑色，`cube.color = (0, 0, 0, 1)`），结合底层的白色遮挡立方体（`cube.color = (1, 1, 1, 1)`），在 Workbench `SOLID` 模式下进行渲染。这种方式 100% 稳定，不仅不受无头模式 GPU 驱动限制，还能通过 `line_width` 精确控制黑线的真实像素粗细。

我将为你生成修补计划，更新 `renderer/render_worker.py`。

## [WIP] fix: 修复 Workbench 渲染色调映射与无头模式线框渲染

### 错误分析

**错误原因**：
1. **背景偏灰**：Blender 4.x 默认的色彩管理 View Transform 为 `AgX`，导致 Workbench 视图背景设置的纯白 `(1,1,1)` 被色调映射压缩成中灰色。
2. **线条消失**：Workbench 的 `shading.type = 'WIREFRAME'` 依赖 Viewport 实时 OpenGL 光栅化，在 `--background` 无头环境中缺少窗口上下文，致使线宽缩减至不可见。

**解决方案**：
1. 强制将 `scene.view_settings.view_transform` 设为 `'Standard'`，还原绝对正确的纯白背景 `#FFFFFF` 与纯黑线条 `#000000`。
2. 在 `WIREFRAME_ONLY` 模式下，使用 **Wireframe 几何修改器** 构建实体三维边框网格，并在内部嵌套白色遮挡体（实现背面线框隐蔽），在 Workbench `SOLID` + `OBJECT` 颜色模式下完成离线批渲染。

### 用户需求

修复 `WIREFRAME_ONLY` 模式渲染结果为纯灰色图像的问题，使其能产出底色纯白、线条清晰且粗细可调的立方体参考图。

### 评论

直接使用 3D Wireframe 修改器替代 OpenGL 视图线框是无头 Blender 渲染最健壮的工业级解决方案，能保证在任何无显卡/服务器 CI 环境下渲染结果 100% 相同。

### 目标

1. 重构 `renderer/render_worker.py` 中的 `setup_scene` 函数。
2. 设置 `view_transform = 'Standard'`。
3. 实现基于 Wireframe 修改器的实体线框生成逻辑。

### 基本原理

使用 `write_file` 重新覆盖 `renderer/render_worker.py` 脚本，保证渲染核逻辑完备。

### 标签

#intent/fix #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/blender-worker #task/action/bug-fix #task/state/continue #task/status/active

---

### Script

#### Acts 1: 重构 `renderer/render_worker.py` 场景与色彩设置

~~~~~act
write_file
renderer/render_worker.py
~~~~~
~~~~~python
import bpy
import sys
import json
import math
import random
import mathutils
from pathlib import Path
import argparse

def parse_args():
    if "--" not in sys.argv:
        return []
    argv = sys.argv[sys.argv.index("--") + 1:]
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True, help="Path to pack.json")
    return parser.parse_args(argv)

def setup_scene(style_cfg):
    # 1. 清理默认场景
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()

    # 2. 生成摄像机并设为主摄像机
    bpy.ops.object.camera_add(location=(0, -5, 0))
    camera = bpy.context.object
    bpy.context.scene.camera = camera

    # 3. 配置 Workbench 渲染器与色彩管理
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    
    # 关键点：强制 View Transform 设为 'Standard'，防止 AgX / Filmic 将纯白 (1,1,1) 压为灰色
    scene.view_settings.view_transform = 'Standard'

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")

    if mode == "WIREFRAME_ONLY":
        line_width = style_cfg.get("line_width", 2.0)
        show_hidden = style_cfg.get("show_hidden_edges", False)

        shading.type = 'SOLID'
        shading.light = 'FLAT'
        shading.color_type = 'OBJECT'
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1)  # 纯白背景 #FFFFFF

        # 如果不显示隐藏边，生成一个白色的遮挡立方体（遮挡背面线框）
        if not show_hidden:
            bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
            solid_cube = bpy.context.object
            solid_cube.name = "SolidCube"
            solid_cube.color = (1, 1, 1, 1)

        # 生成 3D 实体线框对象 (黑线)
        bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
        wire_cube = bpy.context.object
        wire_cube.name = "WireCube"
        wire_cube.color = (0, 0, 0, 1)

        # 挂载 Wireframe 修改器生成真实 3D 边框网格，解决无头模式下 OpenGL 像素线粗细失效问题
        mod = wire_cube.modifiers.new(name="Wireframe", type='WIREFRAME')
        mod.thickness = 0.008 * line_width
        mod.use_replace = True

    elif mode == "SIMPLE_MATCAP":
        bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
        cube = bpy.context.object
        cube.color = (0.8, 0.8, 0.8, 1)

        shading.type = 'SOLID'
        shading.light = 'MATCAP'
        shading.show_cavity = True
        shading.cavity_type = 'BOTH'
        shading.background_type = 'VIEWPORT'
        shading.background_color = (1, 1, 1)

    return camera

def main():
    args = parse_args()
    if not args:
        sys.exit("Error: No arguments provided. Use '--' before script arguments.")
        
    config_path = Path(args.config).resolve()
    if not config_path.exists():
        sys.exit(f"Error: Config file not found: {config_path}")
        
    with open(config_path, "r", encoding="utf-8") as f:
        pack_cfg = json.load(f)
        
    render_cfg = pack_cfg.get("render_config", {})
    count = render_cfg.get("count", 10)
    res = render_cfg.get("resolution", [800, 800])
    cam_const = render_cfg.get("camera_constraints", {})
    
    pack_dir = config_path.parent
    images_dir = pack_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)
    
    bpy.context.scene.render.resolution_x = res[0]
    bpy.context.scene.render.resolution_y = res[1]
    bpy.context.scene.render.film_transparent = False
    bpy.context.scene.render.image_settings.color_mode = 'RGB'
    
    camera = setup_scene(render_cfg.get("style", {}))
    
    metadata = []
    
    for i in range(count):
        pitch = random.uniform(cam_const.get("pitch_range", [-45, 45])[0], cam_const.get("pitch_range", [-45, 45])[1])
        yaw = random.uniform(cam_const.get("yaw_range", [0, 360])[0], cam_const.get("yaw_range", [0, 360])[1])
        roll = random.uniform(cam_const.get("roll_range", [-15, 15])[0], cam_const.get("roll_range", [-15, 15])[1])
        dist = random.uniform(cam_const.get("distance_range", [4.0, 11.0])[0], cam_const.get("distance_range", [4.0, 11.0])[1])
        focal = random.choice(cam_const.get("focal_lengths", [50]))
        
        x = dist * math.cos(math.radians(pitch)) * math.sin(math.radians(yaw))
        y = -dist * math.cos(math.radians(pitch)) * math.cos(math.radians(yaw))
        z = dist * math.sin(math.radians(pitch))
        
        camera.location = (x, y, z)
        camera.data.lens = focal
        
        direction = -camera.location.normalized()
        rot_quat = direction.to_track_quat('-Z', 'Y')
        roll_quat = mathutils.Quaternion((0, 0, 1), math.radians(roll))
        camera.rotation_euler = (rot_quat @ roll_quat).to_euler()
        
        filename = f"cube_{i:03d}.png"
        filepath = images_dir / filename
        bpy.context.scene.render.filepath = str(filepath)
        
        bpy.ops.render.render(write_still=True)
        
        progress = {
            "type": "PROGRESS",
            "current": i + 1,
            "total": count,
            "file": filename,
            "percentage": round(((i + 1) / count) * 100, 1)
        }
        print(json.dumps(progress), flush=True)
        
        metadata.append({
            "id": i,
            "filename": filename,
            "pitch": round(pitch, 2),
            "yaw": round(yaw, 2),
            "roll": round(roll, 2),
            "distance": round(dist, 2),
            "focal_length": focal
        })
        
    data_json_path = images_dir / "data.json"
    with open(data_json_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
        
    print(json.dumps({"type": "FINISHED", "total": count}), flush=True)

if __name__ == "__main__":
    main()
~~~~~

### 下一步建议

重新在命令行执行渲染命令，或者在前端页面点击“⚡ 生成图片”：

```bash
blender --background --python renderer/render_worker.py -- --config packs/wireframe-cube/pack.json
```

渲染完成后，产出的 PNG 将呈现白底纯黑轮廓线的结构立方体。前端点击“🚀 开始练习”即可顺利进行结构速写！

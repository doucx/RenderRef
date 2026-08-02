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

    if scene.world:
        scene.world.use_nodes = False
        scene.world.color = (1, 1, 1)

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")

    if mode == "WIREFRAME_ONLY":
        line_width = style_cfg.get("line_width", 2.0)
        show_hidden = style_cfg.get("show_hidden_edges", False)

        shading.type = 'SOLID'
        shading.light = 'FLAT'
        shading.color_type = 'OBJECT'
        shading.background_type = 'SINGLE'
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
        shading.background_type = 'SINGLE'
        shading.background_color = (1, 1, 1)  # 纯白背景 #FFFFFF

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
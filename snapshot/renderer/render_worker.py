import bpy
import sys
import json
import math
import random
import mathutils
from pathlib import Path
import argparse


def parse_args():
    # Blender 传递给 Python 脚本的参数位于 '--' 之后
    if "--" not in sys.argv:
        return []
    argv = sys.argv[sys.argv.index("--") + 1 :]
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True, help="Path to pack.json")
    return parser.parse_args(argv)


def setup_scene(style_cfg):
    # 1. 清理默认场景
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

    # 2. 生成目标立方体
    bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
    cube = bpy.context.object

    # 3. 生成摄像机并设为主摄像机
    bpy.ops.object.camera_add(location=(0, -5, 0))
    camera = bpy.context.object
    bpy.context.scene.camera = camera

    # 4. 配置 Workbench 渲染器
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")

    # 强制将世界环境设为纯白背景，确保无头渲染时不受视口限制
    world = scene.world
    world.use_nodes = False
    world.color = (1, 1, 1)
    shading.background_type = "WORLD"

    if mode == "WIREFRAME_ONLY":
        # 使用实体化线框保证无头渲染时的清晰度与稳定性
        shading.type = "SOLID"
        shading.light = "FLAT"
        shading.color_type = "OBJECT"
        cube.color = (0, 0, 0, 1)

        # 添加线框修改器，赋予线条实体物理厚度
        wire_mod = cube.modifiers.new(name="Wireframe", type="WIREFRAME")
        wire_mod.thickness = 0.03

    elif mode == "SIMPLE_MATCAP":
        shading.type = "SOLID"
        shading.light = "MATCAP"
        shading.show_cavity = True
        shading.cavity_type = "BOTH"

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

    # 目录准备
    pack_dir = config_path.parent
    images_dir = pack_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    # 全局渲染设置
    bpy.context.scene.render.resolution_x = res[0]
    bpy.context.scene.render.resolution_y = res[1]
    bpy.context.scene.render.film_transparent = False
    bpy.context.scene.render.image_settings.color_mode = "RGB"

    camera = setup_scene(render_cfg.get("style", {}))

    metadata = []

    for i in range(count):
        # 1. 随机生成相机参数
        pitch = random.uniform(
            cam_const.get("pitch_range", [-45, 45])[0],
            cam_const.get("pitch_range", [-45, 45])[1],
        )
        yaw = random.uniform(
            cam_const.get("yaw_range", [0, 360])[0],
            cam_const.get("yaw_range", [0, 360])[1],
        )
        roll = random.uniform(
            cam_const.get("roll_range", [-15, 15])[0],
            cam_const.get("roll_range", [-15, 15])[1],
        )
        dist = random.uniform(
            cam_const.get("distance_range", [4.0, 11.0])[0],
            cam_const.get("distance_range", [4.0, 11.0])[1],
        )
        focal = random.choice(cam_const.get("focal_lengths", [50]))

        # 2. 球坐标系转换为笛卡尔坐标系 (Blender 中 Z 轴朝上)
        # 约定 yaw=0 时摄像机位于 -Y 轴望向中心
        x = dist * math.cos(math.radians(pitch)) * math.sin(math.radians(yaw))
        y = -dist * math.cos(math.radians(pitch)) * math.cos(math.radians(yaw))
        z = dist * math.sin(math.radians(pitch))

        camera.location = (x, y, z)
        camera.data.lens = focal

        # 3. 锁定中心并施加 Roll 旋转
        direction = -camera.location.normalized()
        rot_quat = direction.to_track_quat("-Z", "Y")  # Z轴朝向原点，Y轴朝上
        roll_quat = mathutils.Quaternion((0, 0, 1), math.radians(roll))
        camera.rotation_euler = (rot_quat @ roll_quat).to_euler()

        # 4. 执行渲染
        filename = f"cube_{i:03d}.png"
        filepath = images_dir / filename
        bpy.context.scene.render.filepath = str(filepath)

        bpy.ops.render.render(write_still=True)

        # 5. 向 stdout 输出 JSON 进度
        progress = {
            "type": "PROGRESS",
            "current": i + 1,
            "total": count,
            "file": filename,
            "percentage": round(((i + 1) / count) * 100, 1),
        }
        print(f"RENDERREF_LOG:{json.dumps(progress)}", flush=True)

        # 6. 收集元数据
        metadata.append(
            {
                "id": i,
                "filename": filename,
                "pitch": round(pitch, 2),
                "yaw": round(yaw, 2),
                "roll": round(roll, 2),
                "distance": round(dist, 2),
                "focal_length": focal,
            }
        )

    # 保存元数据到 data.json
    data_json_path = images_dir / "data.json"
    with open(data_json_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(
        f"RENDERREF_LOG:{json.dumps({'type': 'FINISHED', 'total': count})}", flush=True
    )


if __name__ == "__main__":
    main()

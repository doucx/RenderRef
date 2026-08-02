import sys
import json
import argparse
import mathutils
from pathlib import Path

# 将 renderer 目录添加到 sys.path，支持 Blender 内部 Python 环境导入子模块
renderer_dir = Path(__file__).resolve().parent
if str(renderer_dir) not in sys.path:
    sys.path.insert(0, str(renderer_dir))

import bpy
from utils.logger import IPCLogger
from utils.metadata import MetadataCollector
from camera.math_utils import spherical_to_cartesian, calculate_camera_rotation
from camera.sampler import CameraSampler
from objects.primitives import setup_base_scene
from styles.workbench import apply_workbench_style


def parse_args():
    if "--" not in sys.argv:
        return []
    argv = sys.argv[sys.argv.index("--") + 1 :]
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", required=True, help="Path to pack.json")
    return parser.parse_args(argv)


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

    # 目录与收集器准备
    pack_dir = config_path.parent
    images_dir = pack_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    meta_collector = MetadataCollector(images_dir)

    # 全局渲染设置
    bpy.context.scene.render.resolution_x = res[0]
    bpy.context.scene.render.resolution_y = res[1]
    bpy.context.scene.render.film_transparent = False
    bpy.context.scene.render.image_settings.color_mode = "RGB"

    # 初始化场景与样式
    cube, camera = setup_base_scene()
    apply_workbench_style(cube, render_cfg.get("style", {}))

    # 相机参数采样器
    sampler = CameraSampler(cam_const)

    for i, shot in enumerate(sampler.generate_shots(count)):
        # 1. 坐标转换与相机放置
        x, y, z = spherical_to_cartesian(shot.pitch, shot.yaw, shot.distance)
        camera.location = (x, y, z)
        camera.data.lens = shot.focal_length

        # 2. 角度朝向与 Roll 旋转
        loc_vec = mathutils.Vector((x, y, z))
        camera.rotation_euler = calculate_camera_rotation(loc_vec, shot.roll)

        # 3. 执行渲染
        filename = f"cube_{i:03d}.png"
        filepath = images_dir / filename
        bpy.context.scene.render.filepath = str(filepath)

        bpy.ops.render.render(write_still=True)

        # 4. 进度与元数据导出
        IPCLogger.report_progress(i + 1, count, filename)
        meta_collector.add_record(
            frame_id=i,
            filename=filename,
            pitch=shot.pitch,
            yaw=shot.yaw,
            roll=shot.roll,
            distance=shot.distance,
            focal_length=shot.focal_length,
        )

    meta_collector.save()
    IPCLogger.report_finished(count)


if __name__ == "__main__":
    main()

这是为您生成的实现 `renderer/render_worker.py` 的计划。

## [WIP] feat: 实现 renderer/render_worker.py 核心渲染脚本

### 用户需求

按照 RenderRef v0.1 白皮书规范，实现渲染的核心脚本 `renderer/render_worker.py`。该脚本由 FastAPI 后端调度，在无头 Blender 进程中运行，解析图包配置并自动渲染 PNG 序列图和元数据文件 `images/data.json`。

### 评论

`render_worker.py` 是 RenderRef 系统的“无头渲染引擎”。通过利用 Blender 的 Workbench 渲染器以及 API 驱动控制摄像机在三维球坐标系中的 Pitch / Yaw / Roll / Distance，我们能够在极短的时间内（毫秒级/帧）完成高清结构立方体与光影立方体的离线批处理渲染，同时通过标准输出流向后端传递 JSON 实时进度。

### 目标

1. 实现命令行参数解析，从 `--config` 获取 `pack.json` 路径。
2. 构建自动化的 Blender 场景重置逻辑（清除默认场景、生成目标立方体、创建渲染摄像机）。
3. 实现基于球坐标系的摄像机定位算法（支持 pitch, yaw, roll, distance 和 focal_length 随机约束）。
4. 实现 Workbench 渲染器配置：
   - `WIREFRAME_ONLY` 模式：白底黑线纯线框呈现。
   - `SIMPLE_MATCAP` 模式：带 Cavity 腔体阴影的三面光影呈现。
5. 遍历渲染，实时向 `stdout` 输出单行进度 JSON：`{"type": "PROGRESS", "current": i, "total": N, "file": "cube_XXX.png"}`。
6. 渲染完成后自动创建并生成 `images/data.json` 索引文件。

### 基本原理

Blender 内置的 Workbench 渲染器（`BLENDER_WORKBENCH`）非常适合生成非真实感（NPR）的结构图与速写参考图，且渲染速度比 EEVEE/Cycles 快数倍。摄像机通过方向向量 `to_track_quat('-Z', 'Y')` 实时锁定世界中心原点 `(0, 0, 0)`，再施加 roll 轴旋转，确保目标立方体始终处于视图中央。

### 标签

#intent/build #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/blender-worker #task/action/implementation #task/state/continue #task/status/active

---

### Script

#### Acts 1: 编写 `renderer/render_worker.py`

编写完整且无外置依赖的 Blender Python 脚本。

~~~~~act
write_file
renderer/render_worker.py
~~~~~
~~~~~python
import sys
import os
import json
import math
import random
import argparse

# 验证运行环境是否在 Blender Python 中
try:
    import bpy
    import mathutils
except ImportError:
    print("错误: 该脚本必须在 Blender 的 Python 环境中运行 (需要 bpy 模块)。", file=sys.stderr)
    sys.exit(1)


def parse_args():
    """解析命令行参数（跳过 Blender 自带的参数，提取 `--` 后的自定义参数）"""
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="RenderRef Blender 渲染工作进程")
    parser.add_argument("--config", required=True, help="图包配置文件 pack.json 的路径")
    return parser.parse_args(argv)


def clear_scene():
    """清空场景中的默认物体"""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cube():
    """在原点创建标准立方体"""
    bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
    cube = bpy.context.active_object
    cube.name = "TargetCube"
    return cube


def create_camera():
    """创建并绑定摄像机"""
    cam_data = bpy.data.cameras.new(name="RenderCamera")
    cam_obj = bpy.data.objects.new("RenderCamera", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj
    return cam_obj


def position_camera(cam_obj, pitch, yaw, roll, distance, focal_length):
    """
    根据球坐标系角度和距离定位摄像机，使其始终对准原点 (0,0,0)
    
    pitch: 俯仰角 (-90 到 90 度)
    yaw: 偏航角 (0 到 360 度)
    roll: 翻滚角 (-180 到 180 度)
    distance: 视距
    focal_length: 焦距 (mm)
    """
    rad_pitch = math.radians(pitch)
    rad_yaw = math.radians(yaw)
    rad_roll = math.radians(roll)

    # 球坐标转换为直角坐标 (Cartesian)
    x = distance * math.cos(rad_pitch) * math.sin(rad_yaw)
    y = -distance * math.cos(rad_pitch) * math.cos(rad_yaw)
    z = distance * math.sin(rad_pitch)

    cam_obj.location = (x, y, z)

    # 摄像机朝向原点 (0, 0, 0)
    direction = mathutils.Vector((0, 0, 0)) - cam_obj.location
    rot_quat = direction.to_track_quat('-Z', 'Y')

    # 叠加 Roll 轴旋转
    roll_quat = mathutils.Quaternion((0, 0, 1), rad_roll)
    cam_obj.rotation_mode = 'QUATERNION'
    cam_obj.rotation_quaternion = rot_quat @ roll_quat

    # 设置焦距
    cam_obj.data.lens = focal_length


def setup_render_engine(scene, resolution, style):
    """配置 Workbench 渲染引擎参数"""
    scene.render.resolution_x = resolution[0]
    scene.render.resolution_y = resolution[1]
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    # 采用极速的 Workbench 渲染引擎
    scene.render.engine = 'BLENDER_WORKBENCH'

    mode = style.get("mode", "WIREFRAME_ONLY")

    if mode == "WIREFRAME_ONLY":
        # 纯白背景、单色白面、叠加黑轮廓线
        scene.display.shading.light = 'FLAT'
        scene.display.shading.color_type = 'SINGLE'
        scene.display.shading.single_color = (1.0, 1.0, 1.0)  # 立方体表面纯白
        
        # 显示边缘线框与轮廓
        scene.display.shading.show_object_outline = True
        scene.display.shading.object_outline_color = (0.0, 0.0, 0.0)
        scene.display.shading.show_wireframes = True

        # 背景颜色 (视口背景设为纯白)
        scene.display.shading.background_type = 'VIEWPORT'
        scene.display.shading.background_color = (1.0, 1.0, 1.0)

    elif mode == "SIMPLE_MATCAP":
        # MatCap 光影，开启 Cavity 腔体阴影展现体积感
        scene.display.shading.light = 'MATCAP'
        scene.display.shading.color_type = 'MATERIAL'
        scene.display.shading.show_cavity = True
        scene.display.shading.cavity_type = 'BOTH'
        scene.display.shading.background_type = 'VIEWPORT'
        scene.display.shading.background_color = (1.0, 1.0, 1.0)


def sample_value(constraint_range):
    """从给定的 [min, max] 范围中随机采样值"""
    return random.uniform(constraint_range[0], constraint_range[1])


def main():
    args = parse_args()
    config_path = os.path.abspath(args.config)

    if not os.path.exists(config_path):
        print(f"错误: 找不到配置文件: {config_path}", file=sys.stderr)
        sys.exit(1)

    with open(config_path, 'r', encoding='utf-8') as f:
        pack_config = json.load(f)

    pack_dir = os.path.dirname(config_path)
    images_dir = os.path.join(pack_dir, "images")
    os.makedirs(images_dir, exist_ok=True)

    render_cfg = pack_config.get("render_config", {})
    count = render_cfg.get("count", 30)
    resolution = render_cfg.get("resolution", [800, 800])
    style = render_cfg.get("style", {})
    constraints = render_cfg.get("camera_constraints", {})

    # 1. 准备场景
    clear_scene()
    cube = setup_cube()
    cam_obj = create_camera()
    scene = bpy.context.scene
    setup_render_engine(scene, resolution, style)

    data_manifest = []

    # 2. 循环渲染
    for i in range(count):
        # 参数随机化
        pitch = sample_value(constraints.get("pitch_range", [-45, 45]))
        yaw = sample_value(constraints.get("yaw_range", [0, 360]))
        roll = sample_value(constraints.get("roll_range", [-15, 15]))
        distance = sample_value(constraints.get("distance_range", [4.0, 11.0]))

        focal_lengths = constraints.get("focal_lengths", [24, 35, 50, 85])
        focal_length = random.choice(focal_lengths)

        # 定位摄像机
        position_camera(cam_obj, pitch, yaw, roll, distance, focal_length)

        # 图像保存路径
        filename = f"cube_{i:03d}.png"
        filepath = os.path.join(images_dir, filename)
        scene.render.filepath = filepath

        # 执行渲染
        bpy.ops.render.render(write_still=True)

        # 收集元数据
        data_manifest.append({
            "id": i,
            "filename": filename,
            "pitch": round(pitch, 2),
            "yaw": round(yaw, 2),
            "roll": round(roll, 2),
            "distance": round(distance, 2),
            "focal_length": focal_length
        })

        # 输出 stdout JSON 进度通知（供 Python 后端 WebSocket 广播）
        progress_msg = {
            "type": "PROGRESS",
            "current": i + 1,
            "total": count,
            "file": filename
        }
        print(json.dumps(progress_msg), flush=True)

    # 3. 写入 images/data.json 索引文件
    manifest_path = os.path.join(images_dir, "data.json")
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(data_manifest, f, indent=2, ensure_ascii=False)

    print(f"渲染完成，成功生成 {count} 张图片与索引 {manifest_path}", flush=True)


if __name__ == "__main__":
    main()
~~~~~

### 下一步建议

`render_worker.py` 已经编写完毕，可以在本地使用 Blender 进行命令行测试（如：`blender --background --python renderer/render_worker.py -- --config packs/wireframe-cube/pack.json`）。

建议下一步进入**阶段二（后端服务搭建）**：
- 实现 `backend/pack_manager.py`（图包读取、解包、写入与状态扫描）。
- 实现 `backend/ws_manager.py`（WebSocket 客户端连接管理与广播）。
- 实现 `backend/main.py`（API 路由定义，并通过 `asyncio.create_subprocess_exec` 调度 Blender 后台任务）。

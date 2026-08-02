这是一个绝佳的入口。构建一个能在 Blender 无头模式下稳定运行并实时返回 JSON 进度的脚本，是整个系统“批处理零延迟体验”的地基。我将为你补全并生成完整的实施计划。

## [WIP] feat: 实现 renderer/render_worker.py 核心渲染脚本

### 用户需求

按照 RenderRef v0.1 白皮书规范，实现渲染的核心脚本 `renderer/render_worker.py`。该脚本由 FastAPI 后端调度，在无头 Blender 进程中运行，解析图包配置并自动渲染 PNG 序列图和元数据文件 `images/data.json`。

### 评论

`render_worker.py` 是 RenderRef 系统的“无头渲染引擎”。通过利用 Blender 的 Workbench 渲染器以及 API 驱动控制摄像机在三维球坐标系中的 Pitch / Yaw / Roll / Distance，我们能够在极短的时间内（毫秒级/帧）完成高清结构立方体与光影立方体的离线批处理渲染，同时通过标准输出流向后端传递 JSON 实时进度。

### 目标

1.  实现命令行参数解析，从 `--config` 获取 `pack.json` 路径。
2.  构建自动化的 Blender 场景重置逻辑（清除默认场景、生成目标立方体、创建渲染摄像机）。
3.  实现基于球坐标系的摄像机定位算法（支持 pitch, yaw, roll, distance 和 focal_length 随机约束）。
4.  实现 Workbench 渲染器配置：
    *   `WIREFRAME_ONLY` 模式：白底黑线纯线框呈现。
    *   `SIMPLE_MATCAP` 模式：带 Cavity 腔体阴影的三面光影呈现。
5.  遍历渲染，实时向 `stdout` 输出单行进度 JSON：`{"type": "PROGRESS", "current": i, "total": N, "file": "cube_XXX.png"}`。
6.  渲染完成后自动创建并生成 `images/data.json` 索引文件。

### 基本原理

Blender 内置的 Workbench 渲染器（`BLENDER_WORKBENCH`）非常适合生成非真实感（NPR）的结构图与速写参考图，且渲染速度比 EEVEE/Cycles 快数倍。摄像机通过方向向量 `to_track_quat('-Z', 'Y')` 实时锁定世界中心原点 `(0, 0, 0)`，再施加 roll 轴旋转，确保目标立方体始终处于视图中央。

### 标签

#intent/build #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/blender-worker #task/action/implementation #task/state/continue #task/status/active

---

### Script

#### Acts 1: 编写 `render_worker.py` 核心逻辑

我们将使用 `write_file` 写入完整的 Blender Python 脚本。由于在无头模式（`--background`）下运行，我们将利用 `sys.argv` 提取参数，并通过 `bpy.context.scene.display.shading` 来配置 Workbench 的渲染属性，最后通过向 `stdout` 打印 JSON 实现与后端的进程间通信。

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
    # Blender 传递给 Python 脚本的参数位于 '--' 之后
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

    # 2. 生成目标立方体
    bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
    cube = bpy.context.object

    # 3. 生成摄像机并设为主摄像机
    bpy.ops.object.camera_add(location=(0, -5, 0))
    camera = bpy.context.object
    bpy.context.scene.camera = camera

    # 4. 配置 Workbench 渲染器
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")

    if mode == "WIREFRAME_ONLY":
        shading.type = 'WIREFRAME'
        shading.wireframe_color_type = 'SINGLE'
        shading.single_color = (0, 0, 0) # 黑线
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
    bpy.context.scene.render.image_settings.color_mode = 'RGB'
    
    camera = setup_scene(render_cfg.get("style", {}))
    
    metadata = []
    
    for i in range(count):
        # 1. 随机生成相机参数
        pitch = random.uniform(cam_const.get("pitch_range", [-45, 45])[0], cam_const.get("pitch_range", [-45, 45])[1])
        yaw = random.uniform(cam_const.get("yaw_range", [0, 360])[0], cam_const.get("yaw_range", [0, 360])[1])
        roll = random.uniform(cam_const.get("roll_range", [-15, 15])[0], cam_const.get("roll_range", [-15, 15])[1])
        dist = random.uniform(cam_const.get("distance_range", [4.0, 11.0])[0], cam_const.get("distance_range", [4.0, 11.0])[1])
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
        rot_quat = direction.to_track_quat('-Z', 'Y') # Z轴朝向原点，Y轴朝上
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
            "percentage": round(((i + 1) / count) * 100, 1)
        }
        print(json.dumps(progress), flush=True)
        
        # 6. 收集元数据
        metadata.append({
            "id": i,
            "filename": filename,
            "pitch": round(pitch, 2),
            "yaw": round(yaw, 2),
            "roll": round(roll, 2),
            "distance": round(dist, 2),
            "focal_length": focal
        })
        
    # 保存元数据到 data.json
    data_json_path = images_dir / "data.json"
    with open(data_json_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
        
    print(json.dumps({"type": "FINISHED", "total": count}), flush=True)

if __name__ == "__main__":
    main()
~~~~~

### 下一步建议

现在我们已经拥有了底层的渲染引擎，可以通过命令行直接验证其运行情况。

建议执行下一步：**进行本地 CLI 验证与进入阶段二（后端服务搭建）**。
1.  你可以在终端中手动执行 `blender --background --python renderer/render_worker.py -- --config packs/wireframe-cube/pack.json`，检查是否成功输出了 JSON 日志，并验证生成的图片。
2.  确认渲染器无误后，我们将使用 FastAPI 编写 `backend/main.py` 和 `backend/ws_manager.py`，实现通过 REST API 触发渲染，并通过 `asyncio.create_subprocess_exec` 捕获该脚本的 stdout，最终通过 WebSocket 推送至前端。

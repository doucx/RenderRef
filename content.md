好的，我将按计划把 `renderer/render_worker.py` 拆分为模块化的子组件（包括相机数学与采样、模型/场景构建、着色风格以及 IPC 日志与元数据收集）。

## [WIP] refactor(renderer): 拆分渲染模块为多文件组件架构

### 用户需求
将目前单一且高耦合的 `renderer/render_worker.py` 脚本解耦拆分为独立、清晰的子模块，提炼出相机算法、对象构建、着色器配置及 IPC 日志管理，以便于后续扩展新的 3D 几何体和渲染风格。

### 评论
这是一项重要的架构重构。将 Blender Python 脚本重构成组件化架构后，未来扩展新功能（如支持更多几何体、EEVEE 真实渲染、斐波那契均匀采样等）将不再需要频繁修改主渲染循环，大大提高了代码的健壮性与易维护性。

### 目标
1. 创建 `renderer/utils/` 子包，包含 `logger.py`（进程间通信日志）与 `metadata.py`（帧元数据收集与导出）。
2. 创建 `renderer/camera/` 子包，包含 `math_utils.py`（坐标转换与朝向计算）与 `sampler.py`（视角参数约束与采样器）。
3. 创建 `renderer/objects/` 子包，包含 `primitives.py`（场景清理与基础模型/相机创建）。
4. 创建 `renderer/styles/` 子包，包含 `workbench.py`（Workbench 渲染风格配置）。
5. 重构 `renderer/render_worker.py` 入口脚本，自动注入 `sys.path` 并使用上述模块串联渲染流程。

### 基本原理
通过在 `render_worker.py` 顶部将 `renderer/` 目录动态添加到 `sys.path`，确保无头 Blender 在调用 Python 脚本时能够顺利导入本地子包。同时将单文件内混杂的逻辑按职责抽取到专门的子组件中，保持接口一致性，确保重构前后对于 FastAPI 后端及前端的数据协议无缝兼容。

### 标签
#intent/refine #flow/ready #priority/medium #comp/runtime #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/render-worker #task/action/refactor #task/state/begin

---

### Script

#### Acts 1: 创建 utils 模块 (日志与元数据管理)

~~~~~act
write_file
renderer/utils/__init__.py
~~~~~
~~~~~python
from .logger import IPCLogger
from .metadata import MetadataCollector

__all__ = ["IPCLogger", "MetadataCollector"]
~~~~~

~~~~~act
write_file
renderer/utils/logger.py
~~~~~
~~~~~python
import json


class IPCLogger:
    @staticmethod
    def report_progress(current: int, total: int, filename: str):
        progress = {
            "type": "PROGRESS",
            "current": current,
            "total": total,
            "file": filename,
            "percentage": round((current / total) * 100, 1),
        }
        print(f"RENDERREF_LOG:{json.dumps(progress)}", flush=True)

    @staticmethod
    def report_finished(total: int):
        print(
            f"RENDERREF_LOG:{json.dumps({'type': 'FINISHED', 'total': total})}",
            flush=True,
        )
~~~~~

~~~~~act
write_file
renderer/utils/metadata.py
~~~~~
~~~~~python
import json
from pathlib import Path
from typing import List, Dict, Any


class MetadataCollector:
    def __init__(self, output_dir: Path):
        self.output_dir = output_dir
        self.records: List[Dict[str, Any]] = []

    def add_record(
        self,
        frame_id: int,
        filename: str,
        pitch: float,
        yaw: float,
        roll: float,
        distance: float,
        focal_length: int,
    ):
        self.records.append(
            {
                "id": frame_id,
                "filename": filename,
                "pitch": round(pitch, 2),
                "yaw": round(yaw, 2),
                "roll": round(roll, 2),
                "distance": round(distance, 2),
                "focal_length": focal_length,
            }
        )

    def save(self):
        data_json_path = self.output_dir / "data.json"
        with open(data_json_path, "w", encoding="utf-8") as f:
            json.dump(self.records, f, indent=2)
~~~~~

#### Acts 2: 创建 camera 模块 (坐标计算与参数采样)

~~~~~act
write_file
renderer/camera/__init__.py
~~~~~
~~~~~python
from .math_utils import spherical_to_cartesian, calculate_camera_rotation
from .sampler import CameraSampler, CameraShot

__all__ = [
    "spherical_to_cartesian",
    "calculate_camera_rotation",
    "CameraSampler",
    "CameraShot",
]
~~~~~

~~~~~act
write_file
renderer/camera/math_utils.py
~~~~~
~~~~~python
import math
import mathutils
from typing import Tuple


def spherical_to_cartesian(pitch: float, yaw: float, dist: float) -> Tuple[float, float, float]:
    """将球坐标 (pitch, yaw, distance) 转换为 Blender 笛卡尔坐标 (x, y, z)。

    约定 yaw=0 时摄像机位于 -Y 轴望向原点。
    """
    x = dist * math.cos(math.radians(pitch)) * math.sin(math.radians(yaw))
    y = -dist * math.cos(math.radians(pitch)) * math.cos(math.radians(yaw))
    z = dist * math.sin(math.radians(pitch))
    return (x, y, z)


def calculate_camera_rotation(location_vec: mathutils.Vector, roll: float) -> mathutils.Euler:
    """计算摄像机朝向原点 (-Z 轴向原点, Y 轴朝上) 并施加 Roll 轴旋转后的欧拉角。"""
    direction = -location_vec.normalized()
    rot_quat = direction.to_track_quat("-Z", "Y")
    roll_quat = mathutils.Quaternion((0, 0, 1), math.radians(roll))
    return (rot_quat @ roll_quat).to_euler()
~~~~~

~~~~~act
write_file
renderer/camera/sampler.py
~~~~~
~~~~~python
import random
from dataclasses import dataclass
from typing import Dict, Any, Generator


@dataclass
class CameraShot:
    pitch: float
    yaw: float
    roll: float
    distance: float
    focal_length: int


class CameraSampler:
    def __init__(self, camera_constraints: Dict[str, Any]):
        self.constraints = camera_constraints

    def sample_shot(self) -> CameraShot:
        pitch_range = self.constraints.get("pitch_range", [-45, 45])
        yaw_range = self.constraints.get("yaw_range", [0, 360])
        roll_range = self.constraints.get("roll_range", [-15, 15])
        dist_range = self.constraints.get("distance_range", [4.0, 11.0])
        focal_lengths = self.constraints.get("focal_lengths", [50])

        return CameraShot(
            pitch=random.uniform(pitch_range[0], pitch_range[1]),
            yaw=random.uniform(yaw_range[0], yaw_range[1]),
            roll=random.uniform(roll_range[0], roll_range[1]),
            distance=random.uniform(dist_range[0], dist_range[1]),
            focal_length=random.choice(focal_lengths),
        )

    def generate_shots(self, count: int) -> Generator[CameraShot, None, None]:
        for _ in range(count):
            yield self.sample_shot()
~~~~~

#### Acts 3: 创建 objects 和 styles 模块

~~~~~act
write_file
renderer/objects/__init__.py
~~~~~
~~~~~python
from .primitives import setup_base_scene

__all__ = ["setup_base_scene"]
~~~~~

~~~~~act
write_file
renderer/objects/primitives.py
~~~~~
~~~~~python
import bpy
from typing import Tuple


def setup_base_scene() -> Tuple[Any, Any]:
    """清理默认场景并创建初始立方体与摄像机。"""
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

    # 生成目标立方体
    bpy.ops.mesh.primitive_cube_add(size=2.0, location=(0, 0, 0))
    cube = bpy.context.object

    # 生成摄像机并设为主摄像机
    bpy.ops.object.camera_add(location=(0, -5, 0))
    camera = bpy.context.object
    bpy.context.scene.camera = camera

    return cube, camera
~~~~~

~~~~~act
write_file
renderer/styles/__init__.py
~~~~~
~~~~~python
from .workbench import apply_workbench_style

__all__ = ["apply_workbench_style"]
~~~~~

~~~~~act
write_file
renderer/styles/workbench.py
~~~~~
~~~~~python
import bpy
from typing import Dict, Any


def apply_workbench_style(cube: Any, style_cfg: Dict[str, Any]):
    """配置 Workbench 渲染引擎及材质/线条样式。"""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"

    shading = scene.display.shading
    mode = style_cfg.get("mode", "WIREFRAME_ONLY")

    # 强制将世界环境设为纯白背景，确保无头渲染时不受视口限制
    world = scene.world
    if world:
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
        wire_mod.thickness = style_cfg.get("line_width", 0.03)

    elif mode == "SIMPLE_MATCAP":
        shading.type = "SOLID"
        shading.light = "MATCAP"
        shading.show_cavity = True
        shading.cavity_type = "BOTH"
~~~~~

#### Acts 4: 重构 render_worker.py 入口文件

~~~~~act
write_file
renderer/render_worker.py
~~~~~
~~~~~python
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
~~~~~

### 下一步建议
- **功能验证**：可在前端界面上点击预设图包（如 `simple-render-cube`）的“生成图片”，验证 Blender 无头渲染是否能顺利运行并实时推送进度。
- **提交 Git**：验证通过后，将生成一个 `[COMMIT]` 计划提交本次渲染模块重构的代码。

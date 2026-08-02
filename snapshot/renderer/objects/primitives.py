import bpy
from typing import Tuple, Any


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

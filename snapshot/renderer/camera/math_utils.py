import math
import mathutils
from typing import Tuple


def spherical_to_cartesian(
    pitch: float, yaw: float, dist: float
) -> Tuple[float, float, float]:
    """将球坐标 (pitch, yaw, distance) 转换为 Blender 笛卡尔坐标 (x, y, z)。

    约定 yaw=0 时摄像机位于 -Y 轴望向原点。
    """
    x = dist * math.cos(math.radians(pitch)) * math.sin(math.radians(yaw))
    y = -dist * math.cos(math.radians(pitch)) * math.cos(math.radians(yaw))
    z = dist * math.sin(math.radians(pitch))
    return (x, y, z)


def calculate_camera_rotation(
    location_vec: mathutils.Vector, roll: float
) -> mathutils.Euler:
    """计算摄像机朝向原点 (-Z 轴向原点, Y 轴朝上) 并施加 Roll 轴旋转后的欧拉角。"""
    direction = -location_vec.normalized()
    rot_quat = direction.to_track_quat("-Z", "Y")
    roll_quat = mathutils.Quaternion((0, 0, 1), math.radians(roll))
    return (rot_quat @ roll_quat).to_euler()

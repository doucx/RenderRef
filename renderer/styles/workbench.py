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

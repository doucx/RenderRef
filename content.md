经过对 `renderer` 模块中各 Python 脚本的排查，找到了导致点击“生成图片”后没有渲染出图片却直接显示“生成完成”的原因。

问题的根源在 `renderer/objects/primitives.py` 文件中：函数 `setup_base_scene()` 的返回值使用了 `Tuple[Any, Any]` 类型注解，但在文件头部引入 `typing` 模块时，仅导入了 `Tuple`，遗漏了 `Any` 的导入。

当 FastAPI 启动 Blender 无头进程并导入 `renderer.objects.primitives` 模块时，Python 解释器在函数定义求值时抛出了 `NameError: name 'Any' is not defined` 异常，导致 Blender 进程在刚启动时便异常退出。

我将生成一个 Quipu WIP 计划来完成针对该问题的修复。

## [WIP] fix: 修复 renderer/objects/primitives.py 缺少 Any 导入导致的渲染崩溃问题

### 错误分析

**错误原因**: 
`renderer/objects/primitives.py` 中 `setup_base_scene` 函数使用 `Tuple[Any, Any]` 作为返回值类型提示，但是顶部的 `from typing import Tuple` 缺失了对 `Any` 的导入。

**执行机制分析**: 
在没有使用 `from __future__ import annotations` 的情况下，Python 会在模块加载阶段对函数类型注解进行评估。当 Blender 进程尝试运行 `render_worker.py` 时，解释器加载 `objects/primitives.py`，遇到未定义的名称 `Any` 瞬间抛出 `NameError` 异常退出。

### 用户需求
修复点击“生成图片”时 Blender 渲染脚本在后台报错崩溃的问题，使渲染流程正常运行并生成对应视角的图片。

### 评论
这是一个隐蔽的 Python 语法/类型注解缺失错误。由于无头模式下的标准输出重定向在进程崩溃初期就被终止，后端捕获到退出信号后没有准确抛出报错堆栈。补充缺失的导入可以立即解决模块加载崩溃。

### 目标
在 `renderer/objects/primitives.py` 顶部的 `typing` 模块导入语句中增加 `Any`，消除类型注解求值时的 `NameError`。

### 基本原理
通过将 `from typing import Tuple` 修改为 `from typing import Tuple, Any`，确保 `Any` 在 `primitives.py` 的作用域内正确可引用，恢复 Blender 渲染 worker 的正常模块加载与脚本执行流程。

### 标签
#intent/fix #flow/ready #priority/high #comp/engine #concept/executor #scope/core #ai/instruct #task/domain/renderer #task/object/primitives #task/action/fix #task/state/begin

---

### Script

#### Acts 1: 修复 `primitives.py` 缺失的 `Any` 导入

在 `renderer/objects/primitives.py` 中为 `typing` 模块补充 `Any` 导入。

~~~~~act
patch_file
renderer/objects/primitives.py
~~~~~
~~~~~python.old
import bpy
from typing import Tuple


def setup_base_scene() -> Tuple[Any, Any]:
~~~~~
~~~~~python.new
import bpy
from typing import Tuple, Any


def setup_base_scene() -> Tuple[Any, Any]:
~~~~~

### 下一步建议
修改完成后，可以重新点击前端的“生成图片”按钮测试渲染。Blender 将成功启动并逐步渲染出图包对应的图片。验证功能正常后，可以再生成一个独立的 `[COMMIT]` 计划提交本次代码修改。

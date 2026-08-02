当前系统可观测性低的原因在于：后端在通过异步子进程执行 Blender 脚本时，仅过滤并解析了带有 `RENDERREF_LOG:` 前缀的特定 JSON 结构日志；对于脚本抛出的 Python 异常堆栈（Traceback）、警告和基础日志则被直接默默忽略。此外，当 Blender 进程异常退出时，广播给前端的信息仅为简陋的 `Blender exited with code X`，未附带任何报错细节。

为了提升系统的可观测性，我将调整 `backend/main.py` 的日志捕获与异常反馈机制：
1. **控制台实时日志输出**：将 Blender 子进程产生的所有标准输出和错误日志实时打印到后端服务的终端。
2. **错误日志上下文收集**：在内存中动态维护一个循环日志缓冲区（保留最后 50 行非结构化日志）。
3. **详细错误回传**：当进程退出码不为 0 时，提取崩溃前的最后若干行堆栈信息，随 WebSocket 的 `FAILED` 状态广播回前端与控制台，以便快速定位问题。

下面是提升系统可观测性的 Quipu WIP 计划：

## [WIP] refactor: 增强后端 Blender 进程日志输出与错误排查可观测性

### 用户需求
提高后端执行 Blender 渲染任务时的可观测性，使开发者可以在后端控制台直接看到 Blender 的实时输出，且当渲染任务发生异常时能在控制台和前端收到详细的 Traceback 报错信息，而不是不透明的退出码。

### 评论
提高子进程调用的透明度是系统稳定性和可维护性的关键环节。引入控制台日志流与上下文错误收集缓冲区后，即使未来的脚本或环境发生任何故障，开发者和用户都能第一时间查看到具体的 Python 堆栈或环境错误。

### 目标
1. 实时将 Blender 子进程的非结构化日志（如 stdout/stderr/Traceback）输出到后端控制台。
2. 收集最近的输出日志缓冲区。
3. 在渲染崩溃（退出码不为 0）时，将包含堆栈上下文信息的详细错误消息打包广播至客户端并记录日志。

### 基本原理
修改 `backend/main.py` 中的 `run_blender_render` 逻辑：在逐行读取 `proc.stdout` 时，除了识别 `RENDERREF_LOG:` JSON 进度通知外，将其余行同步重定向输出至标准终端 `print()`，并装入一个最大长度为 50 行的滑动窗口列表。当 `proc.returncode != 0` 时，拼接最后 10 行输出作为错误消息回传。

### 标签
#intent/refine #flow/ready #priority/high #comp/engine #concept/executor #scope/ux #scope/dx #ai/instruct #task/domain/backend #task/object/logging-observability #task/action/refactor #task/state/begin

---

### Script

#### Acts 1: 优化 `backend/main.py` 中 Blender 子进程的日志捕获与错误响应

~~~~~act
patch_file
backend/main.py
~~~~~
~~~~~python.old
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
        )

        LOG_PREFIX = "RENDERREF_LOG:"
        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            line_str = line.decode("utf-8", errors="replace").strip()
            if LOG_PREFIX in line_str:
                raw_json = line_str.split(LOG_PREFIX, 1)[1]
                try:
                    data = json.loads(raw_json)
                    if data.get("type") == "PROGRESS":
                        curr = data.get("current", 0)
                        tot = data.get("total", 1)
                        await manager.broadcast(
                            {
                                "task_id": pack_id,
                                "status": "RENDERING",
                                "current": curr,
                                "total": tot,
                                "current_file": data.get("file", ""),
                                "percentage": round((curr / tot) * 100, 1),
                            }
                        )
                    elif data.get("type") == "FINISHED":
                        await manager.broadcast(
                            {
                                "task_id": pack_id,
                                "status": "COMPLETED",
                                "current": data.get("total"),
                                "total": data.get("total"),
                                "percentage": 100.0,
                            }
                        )
                except json.JSONDecodeError:
                    pass

        await proc.wait()
        if proc.returncode != 0:
            await manager.broadcast(
                {
                    "task_id": pack_id,
                    "status": "FAILED",
                    "message": f"Blender exited with code {proc.returncode}",
                }
            )
        else:
            await manager.broadcast(
                {"task_id": pack_id, "status": "FINISHED", "percentage": 100.0}
            )
    except Exception as e:
        await manager.broadcast(
            {"task_id": pack_id, "status": "ERROR", "message": str(e)}
        )
    finally:
        active_tasks.pop(pack_id, None)
~~~~~
~~~~~python.new
    print(f"[INFO] 启动 Blender 渲染任务: pack_id={pack_id}")
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT
        )

        LOG_PREFIX = "RENDERREF_LOG:"
        output_logs = []
        while True:
            line = await proc.stdout.readline()
            if not line:
                break
            line_str = line.decode("utf-8", errors="replace").strip()
            if not line_str:
                continue

            if LOG_PREFIX in line_str:
                raw_json = line_str.split(LOG_PREFIX, 1)[1]
                try:
                    data = json.loads(raw_json)
                    if data.get("type") == "PROGRESS":
                        curr = data.get("current", 0)
                        tot = data.get("total", 1)
                        await manager.broadcast(
                            {
                                "task_id": pack_id,
                                "status": "RENDERING",
                                "current": curr,
                                "total": tot,
                                "current_file": data.get("file", ""),
                                "percentage": round((curr / tot) * 100, 1),
                            }
                        )
                    elif data.get("type") == "FINISHED":
                        await manager.broadcast(
                            {
                                "task_id": pack_id,
                                "status": "COMPLETED",
                                "current": data.get("total"),
                                "total": data.get("total"),
                                "percentage": 100.0,
                            }
                        )
                except json.JSONDecodeError:
                    pass
            else:
                print(f"[Blender:{pack_id}] {line_str}")
                output_logs.append(line_str)
                if len(output_logs) > 50:
                    output_logs.pop(0)

        await proc.wait()
        if proc.returncode != 0:
            err_details = "\n".join(output_logs[-10:]) if output_logs else "无控制台日志"
            err_msg = f"Blender 渲染进程异常退出 (退出码 {proc.returncode}):\n{err_details}"
            print(f"[ERROR] {err_msg}")
            await manager.broadcast(
                {
                    "task_id": pack_id,
                    "status": "FAILED",
                    "message": err_msg,
                }
            )
        else:
            await manager.broadcast(
                {"task_id": pack_id, "status": "FINISHED", "percentage": 100.0}
            )
    except Exception as e:
        print(f"[ERROR] 渲染任务触发异常: {e}")
        await manager.broadcast(
            {"task_id": pack_id, "status": "ERROR", "message": str(e)}
        )
    finally:
        active_tasks.pop(pack_id, None)
~~~~~

### 下一步建议
修改完成后，如果 Blender 运行过程中再发生任何脚本语法错误、文件路径缺失或渲染问题，后端控制台将实时打出日志，并且前端弹窗/Toast 会准确显示报错的具体上下文堆栈。确认满意后可进行系统的 Git 提交。

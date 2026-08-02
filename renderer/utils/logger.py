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

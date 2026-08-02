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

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

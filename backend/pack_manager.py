import re
import json
import shutil
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional


def sanitize_pack_id(pack_id: str) -> str:
    if not pack_id or not re.match(r"^[a-zA-Z0-9_-]+$", pack_id):
        raise ValueError("Invalid pack ID format")
    return pack_id


def safe_extract_zip(zip_file: zipfile.ZipFile, target_dir: Path):
    target_dir = target_dir.resolve()
    for member in zip_file.infolist():
        member_path = (target_dir / member.filename).resolve()
        if not str(member_path).startswith(str(target_dir)):
            raise PermissionError(
                f"Path traversal detected in zip entry: {member.filename}"
            )
    zip_file.extractall(target_dir)


PACKS_DIR = Path(__file__).resolve().parent.parent / "packs"


def get_packs_dir() -> Path:
    PACKS_DIR.mkdir(parents=True, exist_ok=True)
    return PACKS_DIR


def list_packs() -> List[Dict[str, Any]]:
    packs_dir = get_packs_dir()
    result = []
    if not packs_dir.exists():
        return result

    for item in packs_dir.iterdir():
        if item.is_dir():
            pack_json_path = item / "pack.json"
            if pack_json_path.exists():
                try:
                    with open(pack_json_path, "r", encoding="utf-8") as f:
                        data = json.load(f)

                    images_dir = item / "images"
                    data_json = images_dir / "data.json"

                    is_rendered = data_json.exists()
                    image_count = 0
                    if is_rendered:
                        try:
                            with open(data_json, "r", encoding="utf-8") as df:
                                images_data = json.load(df)
                                image_count = len(images_data)
                        except Exception:
                            is_rendered = False

                    data["is_rendered"] = is_rendered
                    data["image_count"] = image_count
                    result.append(data)
                except Exception:
                    pass
    return result


def get_pack(pack_id: str) -> Optional[Dict[str, Any]]:
    packs = list_packs()
    for p in packs:
        if p.get("id") == pack_id:
            return p
    return None


def import_pack_file(file_path: Path) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    if file_path.suffix == ".json":
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        pack_id = sanitize_pack_id(data.get("id", ""))
        target_dir = packs_dir / pack_id
        target_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy(file_path, target_dir / "pack.json")
        return data
    elif file_path.suffix in [".zip", ".rrpack"]:
        with zipfile.ZipFile(file_path, "r") as zip_ref:
            safe_extract_zip(zip_ref, packs_dir)
        return {"status": "success"}
    else:
        raise ValueError("Unsupported format")


def delete_pack(pack_id: str) -> bool:
    packs_dir = get_packs_dir()
    target_dir = packs_dir / sanitize_pack_id(pack_id)
    if target_dir.exists() and target_dir.is_dir():
        shutil.rmtree(target_dir)
        return True
    return False


def clear_pack_rendered(pack_id: str) -> bool:
    packs_dir = get_packs_dir()
    images_dir = packs_dir / sanitize_pack_id(pack_id) / "images"
    if images_dir.exists() and images_dir.is_dir():
        shutil.rmtree(images_dir)
        return True
    return False


def create_pack(data: dict) -> Dict[str, Any]:
    pack_id = sanitize_pack_id(data.get("id", ""))
    packs_dir = get_packs_dir()
    target_dir = packs_dir / pack_id
    if target_dir.exists():
        raise ValueError(f"ID '{pack_id}' 的图包已存在")

    target_dir.mkdir(parents=True, exist_ok=True)
    config_path = target_dir / "pack.json"

    default_pack = {
        "version": "1.0",
        "id": pack_id,
        "name": data.get("name", "新练习图包"),
        "description": data.get("description", "请输入图包描述"),
        "author": data.get("author", "RenderRef User"),
        "render_config": data.get(
            "render_config",
            {
                "count": 30,
                "resolution": [800, 800],
                "style": {"mode": "SIMPLE_MATCAP", "background": "SOLID_WHITE"},
                "camera_constraints": {
                    "pitch_range": [-45, 45],
                    "yaw_range": [0, 360],
                    "roll_range": [-15, 15],
                    "distance_range": [4.0, 11.0],
                    "focal_lengths": [24, 35, 50, 85],
                },
            },
        ),
    }
    with open(config_path, "w", encoding="utf-8") as f:
        json.dump(default_pack, f, indent=2, ensure_ascii=False)
    return default_pack


def update_pack(
    pack_id: str, data: dict, clear_rendered: bool = False
) -> Dict[str, Any]:
    packs_dir = get_packs_dir()
    target_dir = packs_dir / sanitize_pack_id(pack_id)
    config_path = target_dir / "pack.json"
    if not config_path.exists():
        raise ValueError(f"未找到 ID 为 '{pack_id}' 的图包")

    with open(config_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    if clear_rendered:
        clear_pack_rendered(pack_id)

    return data

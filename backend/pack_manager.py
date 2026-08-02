import re
import json
import shutil
import zipfile
from pathlib import Path
from typing import List, Dict, Any, Optional

def sanitize_pack_id(pack_id: str) -> str:
    if not pack_id or not re.match(r'^[a-zA-Z0-9_-]+$', pack_id):
        raise ValueError("Invalid pack ID format")
    return pack_id

def safe_extract_zip(zip_file: zipfile.ZipFile, target_dir: Path):
    target_dir = target_dir.resolve()
    for member in zip_file.infolist():
        member_path = (target_dir / member.filename).resolve()
        if not str(member_path).startswith(str(target_dir)):
            raise PermissionError(f"Path traversal detected in zip entry: {member.filename}")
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
        with zipfile.ZipFile(file_path, 'r') as zip_ref:
            safe_extract_zip(zip_ref, packs_dir)
        return {"status": "success"}
    else:
        raise ValueError("Unsupported format")
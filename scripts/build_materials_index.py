#!/usr/bin/env python3
"""Quét thư mục tai-lieu-hoc-tap/ và xuất ra data/materials.json."""
import json
import os
from datetime import datetime, timezone

ROOT_DIR = "tai-lieu-hoc-tap"
OUTPUT_FILE = os.path.join("data", "materials.json")

FOLDER_LABELS = {
    "00_Tong-quan-mon-hoc": "00. Tổng quan môn học & Rubric",
    "01_Quan-ly-tep-va-thu-muc": "I. Nhiệm vụ 1: Quản lý tệp và thư mục",
    "02_Tim-kiem-thong-tin": "II. Nhiệm vụ 2: Tìm kiếm & đánh giá thông tin",
    "03_Viet-Prompt-hieu-qua": "III. Nhiệm vụ 3: Viết Prompt hiệu quả",
    "04_Hop-tac-truc-tuyen": "IV. Nhiệm vụ 4: Hợp tác trực tuyến",
    "05_Sang-tao-noi-dung-AI": "V. Nhiệm vụ 5: Sáng tạo nội dung với AI",
    "06_AI-co-trach-nhiem": "VI. Nhiệm vụ 6: AI có trách nhiệm",
    "99_Ho-so-nop-bai-PDF": "Phụ lục: Hồ sơ xuất PDF lưu trữ",
}

def build_index():
    folders = []
    if not os.path.isdir(ROOT_DIR):
        raise SystemExit(f"Không tìm thấy thư mục {ROOT_DIR}")

    entries = sorted(os.listdir(ROOT_DIR))
    loose_files = []

    for entry in entries:
        if entry.startswith("."):
            continue
        full_path = os.path.join(ROOT_DIR, entry)
        if os.path.isdir(full_path):
            files = []
            for fname in sorted(os.listdir(full_path)):
                if fname.startswith("."):
                    continue
                fpath = os.path.join(full_path, fname)
                if os.path.isfile(fpath):
                    files.append({
                        "name": fname,
                        "path": f"{ROOT_DIR}/{entry}/{fname}",
                        "size": os.path.getsize(fpath),
                    })
            folders.append({
                "folder": entry,
                "title": FOLDER_LABELS.get(entry, entry),
                "files": files,
            })
        elif os.path.isfile(full_path):
            loose_files.append({
                "name": entry,
                "path": f"{ROOT_DIR}/{entry}",
                "size": os.path.getsize(full_path),
            })

    if loose_files:
        folders.insert(0, {
            "folder": "_root",
            "title": "Tài liệu chung",
            "files": loose_files,
        })

    os.makedirs(os.path.dirname(OUTPUT_FILE), exist_ok=True)
    payload = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "root": ROOT_DIR,
        "folders": folders,
    }
    with open(OUTPUT_FILE, "w", encoding="utf-8", newline="\n") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"Đã cập nhật {OUTPUT_FILE} ({len(folders)} thư mục).")

if __name__ == "__main__":
    build_index()

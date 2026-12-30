#!/usr/bin/env python3
"""由 data/entries.json 重新生成 assets/data.js。

运行（在仓库根目录）：
    python3 2026-summary/scripts/build_data.py
"""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "data" / "entries.json"
target = ROOT / "assets" / "data.js"

dataset = json.loads(source.read_text(encoding="utf-8"))
entries = dataset.get("entries", [])

assert isinstance(entries, list) and entries, "entries.json 没有文章"
assert len({e["url"] for e in entries}) == len(entries), "存在重复 URL"
assert all(str(e["url"]).startswith("https://") for e in entries), "只允许 HTTPS 链接"

target.write_text(
    "window.YEAR_REVIEW_DATA = " + json.dumps(dataset, ensure_ascii=False, indent=2) + ";\n",
    encoding="utf-8",
)
print(f"已生成 {target.relative_to(ROOT)}：{len(entries)} 篇")

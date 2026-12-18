"""Generate a Python module containing the dashboard dataset for Workers.

Cloudflare Workers should not rely on ordinary host filesystem reads at runtime.
This build step packages the checked-in JSON dataset into an importable module.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / "data" / "service-usage.json"
target = ROOT / "backend" / "dataset.py"
records = json.loads(source.read_text(encoding="utf-8"))
serialized = json.dumps(records, ensure_ascii=False, separators=(",", ":"))
target.write_text(
    '"""Generated from data/service-usage.json by scripts/embed_dataset.py."""\n'
    "import json\n\n"
    f"RAW = json.loads({serialized!r})\n",
    encoding="utf-8",
)
print(f"Embedded {len(records)} raw records into {target.relative_to(ROOT)}")

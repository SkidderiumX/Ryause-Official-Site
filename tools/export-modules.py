#!/usr/bin/env python3
"""Regenerate ../assets/data/modules.js from the Ryause client's module dump.

Usage (from the site root or anywhere):
    python tools/export-modules.py path/to/modules.json

The site itself has no build step; this script only refreshes the static data
file when the client's modules or settings change.
"""

import json
import sys
from pathlib import Path

CATEGORY_ORDER = [
    "combat", "movement", "player", "world", "render", "network",
    "minigames", "other", "client", "scripts", "profiles",
]

KEEP = ("t", "name", "prefix", "suffix", "value", "min", "max", "step", "options")


def project(module):
    settings = []
    for setting in module.get("settings") or []:
        kind = setting.get("t")
        if kind == "desc":
            settings.append({"t": "desc", "name": setting.get("name", "")})
            continue
        item = {key: setting[key] for key in KEEP if key in setting}
        labels = setting.get("labels")
        if labels:
            item["labels"] = labels
        settings.append(item)
    return {
        "name": module["name"],
        "category": module["category"],
        "lite": bool(module.get("lite")),
        "settings": settings,
    }


def main():
    default = Path(__file__).resolve().parents[2] / "Ryause" / "src" / "main" / "resources" / "assets" / "clickgui" / "modules.json"
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else default
    target = Path(__file__).resolve().parents[1] / "assets" / "data" / "modules.js"

    modules = json.loads(source.read_text(encoding="utf-8-sig"))
    rows = []
    for category in CATEGORY_ORDER:
        rows.extend(m for m in modules if m.get("name") and m.get("category") == category)

    payload = json.dumps([project(m) for m in rows], ensure_ascii=False, indent=2)
    header = (
        "/* Generated from Ryause/src/main/resources/assets/clickgui/modules.json - do not hand-edit.\n"
        "   Regenerate with: python tools/export-modules.py */\n"
        "window.RYAUSE_MODULES = "
    )
    target.write_text(header + payload + ";\n", encoding="utf-8", newline="\n")
    print(f"wrote {target} ({len(rows)} modules)")


if __name__ == "__main__":
    main()

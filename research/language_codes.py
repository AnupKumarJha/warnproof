"""Builds data/language-codes.json and data/oracle/usual-script.json from the IANA language subtag registry.

    node scripts/fetch-sources.mjs language-subtag-registry.txt
    python3 -I research/language_codes.py

The registry changes a few times a year. Newer copies may add codes; ours has the file date 2026-11-30.
"""
from __future__ import annotations
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
records = (ROOT / "data/private/language-subtag-registry.txt").read_text("utf8").split("%%")


def field(record: str, name: str) -> str | None:
    found = re.search(rf"^{name}: (\S+)", record, re.M)
    return found[1] if found else None


languages = [r for r in records if field(r, "Type") == "language" and field(r, "Subtag")]
codes = sorted(field(r, "Subtag") for r in languages if len(field(r, "Subtag")) == 2)
usual = {field(r, "Subtag"): field(r, "Suppress-Script") for r in languages if field(r, "Suppress-Script")}
(ROOT / "data/language-codes.json").write_text(json.dumps(codes, separators=(",", ":")) + "\n", "utf8")
(ROOT / "data/oracle/usual-script.json").write_text(json.dumps(dict(sorted(usual.items())), indent=0) + "\n", "utf8")
print(field(records[0], "File-Date"), len(codes), "two-letter codes,", len(usual), "languages with a usual script")

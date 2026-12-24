"""A second derivation of the national-table and cell-broadcast counts, on random texts.

    npm run build:lib
    uv run --no-project --with gsm0338 python -I research/compare_national_tables.py [--texts 20000] [--seed 1]

It shares no code and, where it can, no data with the library. The plain alphabet comes from the gsm0338 codec (MIT),
the national tables from the print of ETSI TS 123 038 (data/oracle/printed-tables.json) with the six faults of the
print put right, and the arithmetic of parts is written again here from TS 123 038 and TS 123 040.
"""
from __future__ import annotations
import argparse, json, math, pathlib, random, subprocess, unicodedata
import gsm0338  # noqa: F401  registers the codec

ROOT = pathlib.Path(__file__).resolve().parent.parent
PRINT = json.loads((ROOT / "data/oracle/printed-tables.json").read_text("utf8"))["tables"]
# What the print has in the place of those characters.
MISPRINTS = {("te", "single"): "یۍ"}
PUT_RIGHT = {("kn", "locking"): "ಡ", ("pa", "single"): "੭", ("ta", "single"): "௮", ("te", "single"): "౬౭€"}


def plain(char: str) -> int:
    """Septets the default alphabet needs for one character, 0 when it has none."""
    try:
        return len(char.encode("gsm03.38"))
    except UnicodeError:
        return 0


# The codec also encodes the escape code itself, which is not a character anyone types.
BASIC = {chr(c) for c in range(0x2500) if plain(chr(c)) == 1} - {"\x1b"}
EXTENSION = {chr(c) for c in range(0x2500) if plain(chr(c)) == 2} | {"\f"}


def table(language: str, kind: str) -> set[str]:
    chars = set(PRINT[language][kind]["characters"]) | set(PUT_RIGHT.get((language, kind), ""))
    chars -= set(MISPRINTS.get((language, kind), ""))
    return chars | ({"\f"} if kind == "single" else set())


def greedy(costs: list[int], single: int, multi: int) -> int:
    if not costs:
        return 0
    if sum(costs) <= single:
        return 1
    parts, used = 1, 0
    for cost in costs:
        if used + cost > multi:
            parts, used = parts + 1, 0
        used += cost
    return parts


def with_tables(text: str, language: str) -> int | None:
    best = None
    for locking, single in ((True, False), (False, True), (True, True)):
        one = table(language, "locking") if locking else BASIC
        two = table(language, "single") if single else EXTENSION
        costs = [1 if c in one else 2 if c in two else 0 for c in text]
        if 0 in costs:
            continue
        octets = 1 + 3 * locking + 3 * single
        parts = greedy(costs, 160 - math.ceil(octets * 8 / 7), 160 - math.ceil((octets + 5) * 8 / 7))
        best = parts if best is None else min(best, parts)
    return best


def broadcast(text: str) -> int:
    if all(c in BASIC or c in EXTENSION for c in text):
        return greedy([1 if c in BASIC else 2 for c in text], 93, 93)
    # In 16 bits a letter is not parted from its marks or joiners, and a character beyond U+FFFF takes two units.
    units: list[int] = []
    for c in text:
        size = len(c.encode("utf-16-le")) // 2
        if units and (unicodedata.category(c).startswith("M") or c in "\u200c\u200d"):
            units[-1] += size
        else:
            units.append(size)
    return greedy(units, 41, 41)


def main() -> None:
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--texts", type=int, default=20000)
    args.add_argument("--seed", type=int, default=1)
    a = args.parse_args()
    rand = random.Random(a.seed)
    cases = []
    for k in range(a.texts):
        language = list(PRINT)[k % len(PRINT)]
        national = sorted((table(language, "locking") | table(language, "single")) - {"\f", "\r", "\x1b"})
        everyday = sorted(BASIC - {"\r"}) + sorted(EXTENSION - {"\f"})
        share = rand.random()
        # Mostly ASCII beside the national letters: a Greek capital or an umlaut would rule every national table out.
        if rand.random() < 0.95:
            everyday = [c for c in everyday if c.isascii()]
        text = "".join(rand.choice(national if rand.random() < share else everyday) for _ in range(rand.randint(1, 600)))
        # One text in ten holds a character no table has. It is a single 16-bit unit, so pages can still be counted.
        if rand.random() < 0.1:
            text = "".join("中" if rand.random() < 0.02 else "x" for _ in range(rand.randint(1, 600))) + "中"
        cases.append([text, language])
    script = (
        "import {countBroadcast,countWithTables} from './lib/index.js';let s='';process.stdin.on('data',d=>s+=d);"
        "process.stdin.on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(s).map(([t,l])=>"
        "[countWithTables(t,l)?.parts.length??null,countBroadcast(t).pages.length]))))"
    )
    run = subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(cases), cwd=ROOT,
                         capture_output=True, text=True, check=True)
    ours = json.loads(run.stdout)
    tables_wrong = sum(with_tables(t, l) != o[0] for (t, l), o in zip(cases, ours))
    pages_wrong = sum(broadcast(t) != o[1] for (t, l), o in zip(cases, ours))
    held = sum(o[0] is not None for o in ours)
    print(f"seed {a.seed}: {len(cases)} texts, {held} of them held by a national table")
    print(f"national-table message counts different: {tables_wrong}")
    print(f"cell-broadcast page counts different: {pages_wrong}")
    raise SystemExit(1 if tables_wrong or pages_wrong else 0)


if __name__ == "__main__":
    main()

"""Builds data/shift-tables.json and compares it, cell by cell, with the tables printed in ETSI TS 123 038 Annex A.

    node scripts/fetch-sources.mjs            # downloads the two sources into data/private/
    python3 -I research/shift_tables.py       # needs pdftotext (poppler)

Android's GsmAlphabet.java is where the characters come from. The printed standard is the second opinion: every
cell of every table is located by its position on the page, so the comparison does not depend on reading order.
Writes data/oracle/printed-tables.json, the characters as the standard prints them, misprints included.
"""
import json, pathlib, re, subprocess, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
PRIVATE = ROOT / "data/private"
LANGUAGES = {4: ("Bengali", "bn"), 5: ("Gujarati", "gu"), 6: ("Hindi", "hi"), 7: ("Kannada", "kn"), 8: ("Malayalam", "ml"),
             9: ("Oriya", "or"), 10: ("Punjabi", "pa"), 11: ("Tamil", "ta"), 12: ("Telugu", "te"), 13: ("Urdu", "ur")}


def java_tables(name: str) -> list[str]:
    """The Java array NAME as a list of 128-character strings."""
    source = (PRIVATE / "GsmAlphabet.java").read_text("utf8")
    start = source.index("{", source.index(name))
    body = source[start:source.index("\n    };", start)]
    tables = []
    for segment in re.split(r"/\*", body)[1:]:
        text = "".join(re.findall(r'"((?:[^"\\]|\\.)*)"', segment.partition("*/")[2]))
        text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), text)
        for escaped, plain in (("\\n", "\n"), ("\\r", "\r"), ("\\f", "\f"), ('\\"', '"'), ("\\'", "'"), ("\\\\", "\\")):
            text = text.replace(escaped, plain)
        tables.append(text)
    return tables


def pages() -> list[list[tuple[float, float, str]]]:
    """Every word of the PDF with the middle of its box, page by page."""
    out = subprocess.run(["pdftotext", "-bbox", str(PRIVATE / "ts_123038v180000p.pdf"), "-"], capture_output=True, text=True, check=True).stdout
    word = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', re.S)
    return [[((float(a) + float(c)) / 2, (float(b) + float(d)) / 2, html.unescape(t)) for a, b, c, d, t in word.findall(p)] for p in out.split("<page ")[1:]]


PAGES = pages()


def printed(language: str, kind: str) -> tuple[int, dict[int, str]]:
    """PDF page number and {code: character} for one printed table."""
    for number, words in enumerate(PAGES):
        lines: dict[int, list] = {}
        for x, y, t in words:
            lines.setdefault(round(y), []).append((x, t))
        title = [y for y, w in lines.items() if re.match(rf"A\.[23]\.\d+ {language} National Language {kind} Shift Table$", " ".join(t for _, t in sorted(w)))]
        if not title or number < 25:
            continue
        for page, top in ((number, title[0]), (number + 1, 0)):
            grid = read_grid([w for w in PAGES[page] if w[1] > top])
            if grid:
                return page + 1, grid
    raise SystemExit(f"{language} {kind}: table not found")


def read_grid(words) -> dict[int, str]:
    """Rows are the printed row numbers 0 to 15, columns the numbers 0 to 7 to the right of b4 b3 b2 b1."""
    head = next((w for w in sorted(words, key=lambda w: w[1]) if w[2] == "b1"), None)
    if not head:
        return {}
    columns = sorted(x for x, y, t in words if abs(y - head[1]) < 4 and x > head[0] and re.fullmatch("[0-7]", t))
    if len(columns) != 8:
        return {}
    left = columns[0] - (columns[1] - columns[0]) * 0.45
    rows = sorted(((y, int(t)) for x, y, t in words if y > head[1] + 4 and head[0] + 8 < x < columns[0] - 12 and re.fullmatch(r"\d{1,2}", t)))
    rows = rows[:16]
    if [r for _, r in rows] != list(range(16)):
        return {}
    grid: dict[int, str] = {}
    gap = (rows[-1][0] - rows[0][0]) / 15
    for x, y, t in words:
        if x <= left or y < rows[0][0] - gap or y > rows[-1][0] + gap * 0.6:
            continue
        if abs(y - head[1]) < 4:
            continue
        # Single shift tables print the row number a little under its cells, so the shift is measured, not assumed.
        row = min(rows, key=lambda r: abs(r[0] - y - OFFSET(rows, words, left, head)))[1]
        column = min(range(8), key=lambda c: abs(columns[c] - x))
        char = " " if t == "SP" else "\n" if t == "LF" else "\r" if t == "CR" else chr(int(t, 16)) if re.fullmatch("[0-9A-F]{4}", t) else t
        # "1)" points at a footnote. A dotted circle is a stray mark of the word processor beside 0B33 in the Oriya table.
        if re.fullmatch(r"\d\)", t) or "\u25cc" in t:
            continue
        grid[column * 16 + row] = grid.get(column * 16 + row, "") + char
    return grid


def OFFSET(rows, words, left, head) -> float:
    """How far the row numbers sit below the cells they belong to: the usual distance from a cell to the next number."""
    gaps = []
    for x, y, _ in words:
        if x > left and rows[0][0] - 20 < y < rows[-1][0] + 2 and abs(y - head[1]) > 4:
            gaps.append(min((r - y for r, _ in rows if r - y > -2), default=0))
    gaps.sort()
    return gaps[len(gaps) // 2] if gaps else 0


def main() -> None:
    locking, single = java_tables("String[] sLanguageTables"), java_tables("String[] sLanguageShiftTables")
    ours, paper, total = {}, {}, 0
    for code, (name, tag) in LANGUAGES.items():
        ours[tag] = {"id": code, "locking": "".join(sorted(set(locking[code]) - {"\uffff"})), "single": "".join(sorted(set(single[code]) - {" "}))}
        paper[tag] = {}
        for kind, table, blank in (("Locking", locking[code], "\uffff"), ("Single", single[code], " ")):
            page, grid = printed(name, kind)
            # Android writes a space for a cell the standard leaves empty. The page break (cell 0/10) is printed as "3)".
            shown = [grid.get(k, " ") for k in range(128)]
            wrong = [(f"{k // 16}/{k % 16}", shown[k], table[k]) for k in range(128) if shown[k] != table[k] and table[k] not in (blank, "\f")]
            total += len(wrong)
            paper[tag][kind.lower()] = {"page": page, "characters": "".join(sorted({c for c in grid.values() if len(c) == 1}))}
            print(f"{name:10} {kind:8} PDF p. {page}: {len(grid):3} cells printed, {len(wrong)} differ", wrong or "")
    print("cells that differ:", total)
    (ROOT / "data/shift-tables.json").write_text(json.dumps(ours, ensure_ascii=True, indent=1), "utf8")
    (ROOT / "data/oracle").mkdir(exist_ok=True)
    (ROOT / "data/oracle/printed-tables.json").write_text(json.dumps({"source": "ETSI TS 123 038 V18.0.0, Annex A.2 and A.3, read by position with research/shift_tables.py", "tables": paper}, ensure_ascii=True, indent=1) + "\n", "utf8")


main()

"""Builds data/fcc-templates.json from the FCC's Word file and counts its blanks a second way.

    node scripts/fetch-sources.mjs fcc-templates.docx
    python3 -I research/fcc_templates.py

The blanks are counted here with nothing but the square brackets, so that src/core/gaps.ts has something to be
compared with that was not written the same way. The counts are the expected values of the proof group "blanks".
"""
from __future__ import annotations
import collections, html, json, pathlib, re, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
TAGS = "en ar zh-Hans zh-Hant fr de ht hi it ko pt ru es tl vi".split()
TOKEN = re.compile(r"<w:t(?: [^>]*)?>([^<]*)</w:t>|(<w:br/>|<w:br [^>]*>|</w:p>|<w:tab/>)", re.S)


def words(xml: str) -> str:
    text = "".join("\n" if m[2] else html.unescape(m[1]) for m in TOKEN.finditer(xml))
    return re.sub(r"[ \u00a0]+", " ", text).strip()


document = zipfile.ZipFile(ROOT / "data/private/fcc-templates.docx").read("word/document.xml").decode("utf8")
tables: dict[str, list[tuple[str, str]]] = collections.OrderedDict()
language = ""
# The heading before each table names its language. A table can continue on the next page as a new table.
for part in re.split(r"(<w:tbl>.*?</w:tbl>)", document, flags=re.S):
    if not part.startswith("<w:tbl>"):
        headings = re.findall(r"([A-Z][A-Za-z() ]+?) (?:Templates|Template)\b", words(part))
        language = headings[-1].strip() if headings else language
        continue
    for row in re.findall(r"<w:tr[ >].*?</w:tr>", part, re.S):
        cells = [words(c) for c in re.findall(r"<w:tc>.*?</w:tc>", row, re.S)]
        if len(cells) >= 2 and cells[0] and cells[1] and not cells[0].startswith("Template"):
            tables.setdefault(language, []).append((" ".join(cells[0].split()), cells[1]))

assert len(tables) == 15 and all(len(rows) == 18 for rows in tables.values())
templates = [name for name, _ in tables["English"]]
result = {
    "source": "Federal Communications Commission, DA 25-12, fillable alert templates (DOCX)",
    "templates": templates,
    "languages": [{"tag": t, "name": n, "texts": [x for _, x in rows]} for t, (n, rows) in zip(TAGS, tables.items())],
}
path = ROOT / "data/fcc-templates.json"
new = json.dumps(result, ensure_ascii=False, separators=(",", ":"))
print("the same as the file in the repository" if path.exists() and path.read_text("utf8").strip() == new else "CHANGED")
path.write_text(new, "utf8")

KINDS = {"SENDING AGENCY": "sender", "LOCATION": "place", "TIME": "time", "URL": "link"}
blanks = lambda text: collections.Counter(KINDS.get(b.strip().upper(), b) for b in re.findall(r"\[([^\[\]]*)\]", text))
print(dict(sum((blanks(x) for rows in result["languages"] for x in rows["texts"]), collections.Counter())))
english = [set(blanks(x)) for x in result["languages"][0]["texts"]]
for rows in result["languages"][1:]:
    for name, first, text in zip(templates, english, rows["texts"]):
        if set(blanks(text)) != first:
            missing, extra = sorted(first - set(blanks(text))), sorted(set(blanks(text)) - first)
            print(f"{rows['tag']}: {name}: missing {missing}, extra {extra}")

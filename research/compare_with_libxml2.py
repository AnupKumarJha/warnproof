"""Compares Warnproof with libxml2 running the official OASIS schema: the same verdict, and the same words?

    node scripts/fetch-sources.mjs CAP-v1.2.xsd && npm run build:lib
    uv run --no-project --with lxml python -I research/compare_with_libxml2.py [--mutants 6000] [--seed 1] [FOLDER ...]

FOLDER holds real alerts (*.xml or *.cap). Without one, the public files in data/fixtures and data/examples are used.
Mutants are copies of those files with one or two random injuries: a field removed, doubled, moved, renamed or given
an odd value, or a stray character anywhere.
"""
from __future__ import annotations
import argparse, collections, json, pathlib, random, re, subprocess, tempfile
from lxml import etree

ROOT = pathlib.Path(__file__).resolve().parent.parent
CAP = "{urn:oasis:names:tc:emergency:cap:1.2}"
SCHEMA = etree.XMLSchema(etree.parse(str(ROOT / "data/private/CAP-v1.2.xsd")))
VALUES = [b"", b" ", b"Actual", b"actual", b"Met", b"Severe", b" Severe", b"12", b"1.5", b"-3", b"+.5", b"1e3", b"x]]>y",
          b"2026-12-24T10:00:00Z", b"2026-12-24T10:00:00+05:30", b"2026-13-01T10:00:00+05:30", b"2026-02-29T10:00:00-00:00",
          b"2024-02-29T24:00:00+14:00", b"2026-12-24T10:00:00.5+05:30", b" 2026-12-24T10:00:00+05:30 ",
          b"2026-12-24T10:00:00+14:01", b"en_US", b"hi-IN", b"toolonglanguage", b"http://a.b/c d", b"http://a.b/%zz",
          b"a&amp;b", b"a&b", b"<b>x</b>", b"&nbsp;", b"&#x41;", b"&#0;", b"<![CDATA[Met]]>", b"\xc2\xa0", b"a\r\nb"]
STRAY = [b"", b"<", b">", b"&", b'"', b" ", b"\x01", b"<!-- x -->", b"<!-- x -- y -->", b"<?p x?>", b"]]>", b"\xff"]


def libxml2(data: bytes) -> tuple[bool, str, list | None]:
    try:
        root = etree.fromstring(data, etree.XMLParser(resolve_entities=False, huge_tree=True))
    except etree.XMLSyntaxError as e:
        return False, f"syntax: {e}"[:120], None
    valid = SCHEMA.validate(root)
    first = lambda node, path: ("".join(n.itertext()) if (n := node.find(path)) is not None else "").strip()
    words = [[first(i, CAP + "event"), first(i, CAP + "headline"), first(i, CAP + "description"),
              first(i, CAP + "instruction"), first(i, f"{CAP}area/{CAP}areaDesc")] for i in root.iter(CAP + "info")]
    return valid, "" if valid else str(SCHEMA.error_log.last_error)[:160], words


def compare(label: str, folders: list[pathlib.Path]) -> int:
    run = subprocess.run(["node", str(ROOT / "research/verdicts.mjs"), *map(str, folders)], capture_output=True, text=True, check=True)
    counts, disagree, texts, different = collections.Counter(), [], 0, []
    for path, ours in json.loads(run.stdout).items():
        valid, why, words = libxml2(pathlib.Path(path).read_bytes())
        counts[valid] += 1
        if valid != ours["valid"]:
            disagree.append((pathlib.Path(path).name, "libxml2:", valid, why, "| Warnproof:", ours["valid"], ours["why"]))
        if valid and ours["valid"]:
            texts += sum(len(block) for block in words)
            # Longer fields are cut at 20,000 characters on purpose, and both sides lose blank space at the ends.
            if [[t.strip("\ufeff")[:20000].replace("\r\n", "\n").replace("\r", "\n") for t in b] for b in words] != ours["words"]:
                different.append(pathlib.Path(path).name)
    print(f"{label}: {sum(counts.values())} files, {counts[True]} valid and {counts[False]} not. "
          f"Different verdict: {len(disagree)}. Fields compared: {texts}. Files with different words: {len(different)}")
    for d in disagree[:20]:
        print("   ", *d)
    for d in different[:20]:
        print("    words differ in", d)
    return len(disagree) + len(different)


def injure(data: bytes, rng: random.Random) -> bytes:
    for _ in range(rng.choice((1, 1, 1, 2))):
        fields = list(re.finditer(rb"<((?:\w+:)?\w+)(?: [^<>]*)?(?<!/)>([^<]*)</\1>", data))
        one, kind = rng.choice(fields), rng.randrange(8)
        if kind == 0:
            data = data[: one.start()] + data[one.end():]
        elif kind == 1:
            data = data[: one.end()] + one[0] + data[one.end():]
        elif kind == 2:
            a, b = sorted((one, rng.choice(fields)), key=lambda m: m.start())
            if a.start() != b.start():
                data = data[: a.start()] + b[0] + data[a.end(): b.start()] + a[0] + data[b.end():]
        elif kind <= 5:
            data = data[: one.start(2)] + rng.choice(VALUES) + data[one.end(2):]
        elif kind == 6:
            data = data[: one.start(1)] + rng.choice((b"foo", b"cap:value", b"event", b"web")) + data[one.end(1):]
        else:
            at = rng.randrange(len(data))
            data = data[:at] + rng.choice(STRAY) + data[at + rng.choice((0, 1)):]
    return data


if __name__ == "__main__":
    ask = argparse.ArgumentParser()
    ask.add_argument("folders", nargs="*", type=pathlib.Path)
    ask.add_argument("--mutants", type=int, default=6000)
    ask.add_argument("--seed", type=int, default=1)
    given = ask.parse_args()
    folders = given.folders or [ROOT / "data/examples", *(ROOT / "data/fixtures" / d for d in ("oasis", "google", "wmo"))]
    print("libxml2", ".".join(map(str, etree.LIBXML_VERSION)))
    compare("files as they are", folders)
    sources = [f.read_bytes() for d in folders for f in sorted(d.iterdir()) if f.suffix in (".xml", ".cap") and f.stat().st_size < 9000]
    rng = random.Random(given.seed)
    with tempfile.TemporaryDirectory() as folder:
        for k in range(given.mutants):
            pathlib.Path(folder, f"{k:06}.xml").write_bytes(injure(rng.choice(sources), rng))
        compare(f"mutants, seed {given.seed}", [pathlib.Path(folder)])

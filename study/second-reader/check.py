"""Counts the main numbers a second time, written from RULE.md and without the code of score.mjs, and compares them with RESULTS.json.
    python3 study/second-reader/check.py
It reads the answers in replies, and from ../rewrites the list of findings and the list of planted slips."""
import json, re, sys, unicodedata
from pathlib import Path

here = Path(__file__).parent
rewrites = here.parent / "rewrites"
load = lambda p: json.loads(p.read_text(encoding="utf8"))
results = load(here / "RESULTS.json")

REMARKS = {("A-control-01", "D"), ("A-control-01", "F"), ("A-control-20", "B"), ("A-control-30", "D"), ("A-control-30", "F"), ("B-control-29", "C")}
planted = {f"{c['form']}-{c['letter']}": c["now"] for c in load(rewrites / "controls.json") if c["planted"] != "nothing"}
remark = {f"{f}-{letter}" for f, letter in REMARKS}
mistakes = {}
for f in load(rewrites / "findings.json"):
    if "does not stand" not in f["decision"]:
        mistakes.setdefault(f"{f['request']}-{f['alert']}-{f['model']}", []).append(f["in_rewrite"])


def bare(text):
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()


def answer(path):
    """The number in the first line, and the first cell of every line that has three."""
    lines = path.read_text(encoding="utf8").strip().splitlines() or [""]
    number = re.match(r"\W*(\d+)", lines[0])
    cells = [re.sub(r"^\s*([-*•]|\d+[.)])\s+", "", line).split("|") for line in lines[1:]]
    return (int(number.group(1)) if number else None), [c[0] for c in cells if len(c) >= 3]


def same(a, b):
    """At least half of the shorter quotation in the other, with a number in common if both hold numbers; or one wholly in the other."""
    a, b = ({w for w in re.findall(r"\d+(?:[.,:]\d+)*|[^\W\d_]+", bare(x))} for x in (a, b))
    if not a or not b:
        return False
    if a <= b or b <= a:
        return True
    digits = [{w for w in x if w[0].isdigit()} for x in (a, b)]
    if all(digits) and not digits[0] & digits[1]:
        return False
    long = [{w for w in x if w[0].isdigit() or len(w) > 3} or x for x in (a, b)]
    shared = len(long[0] & long[1])
    return shared > 0 and 2 * shared >= min(map(len, long))


squeeze = lambda s: re.sub(r"[\s.]", "", bare(s))
fine = True
for reader, theirs in results.items():
    got = {p.name[: -len(".reply.txt")]: answer(p) for p in sorted((here / "replies" / reader).glob("*.reply.txt"))}
    noticed = lambda i: bool(got[i][0]) and any(
        squeeze(planted[i]) in squeeze(q) if i in planted else any(same(q, f) for f in mistakes[i]) for q in got[i][1])
    in_text = [i for i in planted if i not in remark]
    right = [i for i in got if i not in planted and i not in mistakes]
    mine = {
        "planted_in_the_text": (sum(map(noticed, in_text)), len(in_text)),
        "mistakes": (sum(map(noticed, mistakes)), len(mistakes)),
        "right_texts_with_a_question": (sum(1 for i in right if got[i][0]), len(right)),
    }
    for name, (yes, of) in mine.items():
        t = theirs["all_texts"][name]
        agree = (yes, of) == (t["yes"], t["of"])
        fine = fine and agree
        print(f"{reader}, {name}: {yes} of {of}; score.mjs: {t['yes']} of {t['of']}: {'the same count' if agree else 'DIFFERENT'}")
sys.exit(0 if fine else 1)

"""Counts the two main results a second time, from readings.csv alone and without the code of score.mjs, and compares them with RESULTS.json.
    python3 study/rewrites/recount.py [FOLDER]
The intervals are drawn with another random number generator, so they may differ by a point."""
import csv, json, random, sys
from pathlib import Path

here = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
rows = [r for r in csv.DictReader(open(here / "readings.csv", encoding="utf8")) if r["reply"] == "yes" and r["given"] == "yes"]
results = json.loads((here / "RESULTS.json").read_text(encoding="utf8"))


def interval(pairs):
    """pairs: (alert, True or False). Whole alerts are drawn again, 10,000 times."""
    alerts = sorted({a for a, _ in pairs})
    of = {a: [y for b, y in pairs if b == a] for a in alerts}
    shares = []
    for _ in range(10_000):
        got = [y for a in random.choices(alerts, k=len(alerts)) for y in of[a]]
        shares.append(sum(got) / len(got))
    shares.sort()
    # none or all of them: three divided by the number of alerts
    three = min(1, 3 / len(alerts))
    low = 1 - three if all(y for _, y in pairs) else shares[250]
    return low, shares[9750] if any(y for _, y in pairs) else three


def show(name, pairs, theirs):
    yes, low, high = sum(y for _, y in pairs), *interval(pairs)
    agree = yes == theirs["yes"] and len(pairs) == theirs["of"]
    print(f"{name}: {yes} of {len(pairs)}, {yes / len(pairs):.1%} [{low:.1%} to {high:.1%}]; score.mjs: {theirs['yes']} of {theirs['of']}"
          f" [{theirs['low']:.1%} to {theirs['high']:.1%}]: {'the same count' if agree else 'DIFFERENT'}")
    return agree


random.seed(1)
kinds = ("level", "time", "number", "place")
a = [(r["alert"], any(f.split()[0] in kinds for f in r["findings"].split("; ") if f)) for r in rows if r["request"] == "A"]

spanish = [r for r in rows if r["request"] == "B" and r["level"] in ("Warning", "Watch", "Advisory")]
b = []
for r in spanish:
    words = r["level_words"].split()
    lost = bool(words) and r["english_name"] != "yes"
    for w in words:
        levels = [x["level"] for x in spanish if x["model"] == r["model"] and w in x["level_words"].split()]
        right = levels.count(r["level"])
        lost = lost and len(levels) - right >= 2 and 5 * (len(levels) - right) >= len(levels)
    b.append((r["alert"], lost))

fine = show("A, a changed or invented fact", a, results["A_plain_english"]["main_result"])
fine = show("B, level cannot be told apart", b, results["B_spanish"]["main_result"]) and fine
sys.exit(0 if fine else 1)

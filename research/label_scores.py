"""Agreement between the two labellers, and precision and recall of the action rule, from the published label files.

    python3 -I research/label_scores.py

Written apart from the TypeScript so that the numbers in docs/VALIDATION.md have a second source.
"""
from __future__ import annotations
import collections, json, pathlib

LABELS = pathlib.Path(__file__).resolve().parent.parent / "data/labels"
first = json.loads((LABELS / "first-200.json").read_text("utf8"))
sealed = json.loads((LABELS / "sealed-71.json").read_text("utf8"))
ACTION, HOLE, PLACE = 0, 1, 2


def kappa(items: list[dict], question: int) -> tuple[float, float]:
    """Share of equal answers, and Cohen's kappa."""
    n = len(items)
    pairs = collections.Counter((i["a"][question], i["b"][question]) for i in items)
    same = sum(v for (a, b), v in pairs.items() if a == b) / n
    a, b = (collections.Counter(i[who][question] for i in items) for who in "ab")
    chance = sum(a[k] * b[k] for k in a | b) / n**2
    return same, (same - chance) / (1 - chance) if chance < 1 else float("nan")


def score(items: list[dict], rule: str) -> str:
    settled = [i for i in items if i["a"][ACTION] == i["b"][ACTION]]
    cells = collections.Counter((i["a"][ACTION], i[rule]) for i in settled)
    hit, miss, false = cells["yes", "yes"], cells["yes", "no"], cells["no", "yes"]
    return (f"precision {hit} of {hit + false}, recall {hit} of {hit + miss}, "
            f"correct silence {cells['no', 'no']}, labellers disagreed {len(items) - len(settled)}")


development = [i for i in first if i["split"] == "dev"]
unseen = [i for i in first if i["split"] == "held-out"]
for name, question in (("says what to do", ACTION), ("has a gap", HOLE), ("names a place", PLACE)):
    for label, items in (("all 200", first), ("development", development), ("unseen half", unseen), ("sealed", sealed)):
        same, k = kappa(items, question)
        print(f"{name:16} {label:12} n={len(items):3}  same answer {same:.1%}  kappa {k:.4f}")
print()
print("development, today's rule   ", score(development, "rule"))
print("unseen half, first run      ", score(unseen, "ruleFirstRun"))
print("unseen half, today's rule   ", score(unseen, "rule"), "(the rule had seen it by then)")
print("sealed set, the only run    ", score(sealed, "rule"))

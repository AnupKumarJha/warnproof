"""What would one AI reader have found alone, beside the check by rules? Counted after the results, from findings.json and check.csv.
    python3 study/rewrites/readers-alone.py
A reader noticed a reply if it raised a finding there that stands in the end. It asked for nothing if it raised something in a reply in which nothing
stands. The list of what stands was made from what these two readers raised, so a slip that both overlooked is not in it: the numbers flatter them."""
import csv, json
from pathlib import Path

here = Path(__file__).parent
replies = [(r["request"], r["alert"], r["model"]) for r in csv.DictReader(open(here / "readings.csv", encoding="utf8")) if r["reply"] == "yes"]
raised, stands = {"one": set(), "two": set()}, set()
for f in json.loads((here / "findings.json").read_text(encoding="utf8")):
    reply = (f["request"], f["alert"], f["model"])
    for reader in ("one", "two"):
        if f["found_by"] in (reader, "both"):
            raised[reader].add(reply)
    if "does not stand" not in f["decision"]:
        stands.add(reply)
# As in score.mjs: telephone numbers and advice are left aside, and in Spanish the level.
marked = {(r["request"], r["alert"], r["model"]) for r in csv.DictReader(open(here / "check.csv", encoding="utf8"))
          if r["verdict"] in ("changed", "not in the official text") and r["fact"] not in ("phone", "advice")
          and not (r["request"] == "B" and r["fact"] == "level")}

print(f"{len(replies)} replies, {len(stands)} with a changed or invented fact")
names = {"one": "reader one, claude-opus-5-6", "two": "reader two, gpt-6.3-astra"}
ways = {"the check by rules, first run": marked}
ways |= {names[r]: raised[r] for r in names}
ways |= {f"rules or {names[r]}": marked | raised[r] for r in names}
for name, got in ways.items():
    print(f"{name}: noticed {len(got & stands)} of {len(stands)}, asked for nothing in {len(got - stands)} of {len(replies) - len(stands)}")

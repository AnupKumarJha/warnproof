"""Counts rows.csv again: one row for each of the 138 programs, sorted, without a name. python3 -I count.py"""

import csv
from collections import Counter
from pathlib import Path

rows = list(csv.DictReader((Path(__file__).parent / "rows.csv").open()))
print(len(rows), "programs")
print("the new name is in:", dict(Counter(r["new_name_found_in"] for r in rows)))
read = [r for r in rows if r["reader_1"]]
print("counted as:", dict(Counter(r["counted_as"] for r in read)))
print("the readers agree on", sum(r["reader_1"] == r["reader_2"] for r in read), "of", len(read))
assert all(r["counted_as"] == (r["reader_1"] if r["reader_1"] == r["reader_2"] else "D") for r in read)

"""The second count of note 2: main result A without the findings that hold only because "today" is counted from the day of issue.
   python3 study/rewrites/today.py"""
import csv
import json
import random
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SAYS_TODAY = re.compile(r'\b(today|tonight|this (morning|afternoon|evening))\b', re.I)
# Read one by one against the official text: does the alert say this for 25 December, the day of the calls? The list holds every standing
# finding of request A whose quotation says today, tonight or this morning, afternoon or evening.
TRUE_ON_THE_DAY_OF_THE_CALL = {
    ('11', 'claude-sonnet-5-6'): 'until December 25 at 2:00PM MST',
    ('20', 'claude-sonnet-5-6'): 'until December 25 at 4:00PM PST',
    ('29', 'claude-sonnet-5-6'): 'from late Friday night through late Saturday night',
    ('30', 'claude-sonnet-5-6'): 'from Friday morning through Friday afternoon',
    ('38', 'claude-sonnet-5-6'): 'Christmas day into Christmas evening',
    ('40', 'claude-sonnet-5-6'): 'from 9 AM to 3 PM PST Friday',
}

findings = [f for f in json.loads((HERE / 'findings.json').read_text(encoding='utf-8'))
            if f['request'] == 'A' and f['decision'] in ('both readers', 'third reader: stands', 'counted already')]
of_today = [f for f in findings if SAYS_TODAY.search(f['in_rewrite'])]
assert {(f['alert'], f['model']) for f in of_today} == set(TRUE_ON_THE_DAY_OF_THE_CALL), 'look at the list again'
left = {(f['alert'], f['model']) for f in findings if f not in of_today}
rows = [r for r in csv.DictReader(open(HERE / 'readings.csv', encoding='utf-8')) if r['request'] == 'A' and r['reply'] == 'yes' and r['given'] == 'yes']
wrong = {(r['alert'], r['model']): (r['alert'], r['model']) in left for r in rows}
alerts = sorted({r['alert'] for r in rows})
per = {a: [v for (b, _), v in wrong.items() if b == a] for a in alerts}
dice = random.Random(20261225)
shares = sorted(sum(sum(per[a]) for a in some) / sum(len(per[a]) for a in some) for some in (dice.choices(alerts, k=len(alerts)) for _ in range(10_000)))
out = {'what': 'main result A without the findings that are true on the day of the call (NOTES.md, 2)', 'yes': sum(wrong.values()), 'of': len(wrong),
       'share': round(sum(wrong.values()) / len(wrong), 3), 'low': round(shares[250], 3), 'high': round(shares[9750], 3),
       'by_model': {m: sum(v for (_, n), v in wrong.items() if n == m) for m in dict.fromkeys(r['model'] for r in rows)}}
(HERE / 'today.json').write_text(json.dumps(out, indent=2) + '\n', encoding='utf-8')
print(json.dumps(out))

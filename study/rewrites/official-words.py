"""The count of note 1: whose Spanish word for the level the translations use. Written before readings.csv existed.
   python3 study/rewrites/official-words.py   reads readings.csv, writes official-words.json"""
import csv
import json
import random
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
SERVICE = {'Warning': 'aviso', 'Watch': 'vigilancia', 'Advisory': 'advertencia'}  # US National Weather Service, data/SOURCES.md
THIS, OTHER, ELSE, NONE = "the Service's word for this level", "the Service's word for another level", 'another word', 'no word'


def verdict(level, words):
    first = words.split()[0] if words.split() else ''
    if not first:
        return NONE
    if first == SERVICE[level]:
        return THIS
    return OTHER if first in SERVICE.values() else ELSE


def interval(rows, test, draws=10_000, seed=20261225):
    """95%, from drawing whole alerts again."""
    dice = random.Random(seed)
    per = {}
    for r in rows:
        good, n = per.get(r['alert'], (0, 0))
        per[r['alert']] = (good + test(r), n + 1)
    groups = list(per.values())
    shares = sorted(sum(g for g, _ in some) / sum(n for _, n in some) for some in (dice.choices(groups, k=len(groups)) for _ in range(draws)))
    return [round(shares[int(0.025 * draws)], 3), round(shares[int(0.975 * draws)], 3)]


def main():
    rows = [r for r in csv.DictReader(open(HERE / 'readings.csv', encoding='utf-8'))
            if r['request'] == 'B' and r['reply'] == 'yes' and r['given'] == 'yes' and r['level'] in SERVICE]
    count = lambda some: {k: Counter(verdict(r['level'], r['level_words']) for r in some)[k] for k in (THIS, OTHER, ELSE, NONE)}
    models = list(dict.fromkeys(r['model'] for r in rows))
    out = {
        'what': 'translations of a Warning, a Watch or an Advisory, by the first word for the level (note-1-official-words.md)',
        'of': len(rows),
        'all': count(rows),
        'share_with_the_word_for_another_level': round(sum(verdict(r['level'], r['level_words']) == OTHER for r in rows) / len(rows), 3),
        'interval_95': interval(rows, lambda r: verdict(r['level'], r['level_words']) == OTHER),
        'by_level': {l: {'of': sum(r['level'] == l for r in rows), **count([r for r in rows if r['level'] == l]),
                         'first_words': dict(Counter((r['level_words'].split() or ['(none)'])[0] for r in rows if r['level'] == l).most_common())} for l in SERVICE},
        'by_model': {m: count([r for r in rows if r['model'] == m]) for m in models},
    }
    (HERE / 'official-words.json').write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    assert [verdict('Warning', w) for w in ('aviso', 'advertencia', 'alerta', '', 'vigilancia aviso')] == [THIS, OTHER, ELSE, NONE, OTHER]
    main()

#!/usr/bin/env python3
"""Builds the word pool used by the study lists.

Inputs (download them yourself; none is redistributed here):
  --wordnet DIR   Princeton WordNet 3.x `dict` files (index.noun, data.noun, lexnames)
  --cmudict FILE  CMU Pronouncing Dictionary
  --glove FILE    glove.6B.zip (vectors are Public Domain, PDDL)
  wordfreq        pip install wordfreq  (word frequencies, CC BY-SA 4.0)

Every curated word must pass four checks: WordNet lists it as a noun, it is
familiar (Zipf frequency >= 2.4), its syllables are known, and it has a
semantic vector. Vectors are reduced to 16 dimensions and stored as int8, so
the app can keep lists from being about one topic without shipping a model.
"""
import argparse, collections, io, json, re, sys, zipfile
import numpy as np
from wordfreq import zipf_frequency

DIMS = 16

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--curated', required=True)
    ap.add_argument('--wordnet', required=True)
    ap.add_argument('--cmudict', required=True)
    ap.add_argument('--glove', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()

    curated, seen = [], {}
    for line in open(a.curated, encoding='utf8'):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        cat, words = line.split(':')
        for w in words.split():
            if w in seen:
                sys.exit(f'{w} is listed under both {seen[w]} and {cat}')
            seen[w] = cat
            curated.append((w, cat))

    nouns = set()
    for line in open(f'{a.wordnet}/index.noun', encoding='utf8'):
        if not line.startswith('  '):
            nouns.add(line.split(' ', 1)[0])

    syllables = {}
    for line in open(a.cmudict, encoding='latin1'):
        p = line.split()
        if len(p) < 3:
            continue
        w = p[0].lower()
        phones = p[2:] if p[1].isdigit() else p[1:]
        syllables.setdefault(w, sum(x[-1].isdigit() for x in phones))
    # Not in the dictionary, counted by hand.
    syllables.update({'satchel': 2, 'dragonfly': 3, 'chickpea': 2, 'peeler': 2, 'grater': 2, 'lunchbox': 2,
                      'lightbulb': 2, 'pillowcase': 3, 'doormat': 2, 'hacksaw': 2, 'paperclip': 3,
                      'forklift': 2, 'samosa': 3, 'lychee': 2, 'okra': 2, 'cobweb': 2, 'unicycle': 4,
                      'turnstile': 2, 'mongoose': 2, 'megaphone': 3, 'treadmill': 2, 'toucan': 2,
                      'omelette': 2, 'nectarine': 3, 'partridge': 2, 'stork': 1, 'kebab': 2})

    wanted = {w for w, _ in curated}
    vec = {}
    with zipfile.ZipFile(a.glove) as z, z.open('glove.6B.100d.txt') as raw:
        for line in io.TextIOWrapper(raw, encoding='utf8'):
            w, rest = line.split(' ', 1)
            if w in wanted:
                vec[w] = np.array(rest.split(), dtype=np.float32)
                if len(vec) == len(wanted):
                    break

    rows, dropped = [], []
    for w, cat in curated:
        z = zipf_frequency(w, 'en')
        why = []
        if w not in nouns: why.append('not a WordNet noun')
        if z < 2.4: why.append(f'rare ({z})')
        if w not in syllables: why.append('syllables unknown')
        if w not in vec: why.append('no vector')
        if not re.fullmatch(r'[a-z]{3,9}', w): why.append('length')
        (dropped if why else rows).append((w, cat, z, why))
    for w, cat, z, why in dropped:
        print('dropped', w, '-', ', '.join(why))

    X = np.stack([vec[w] / np.linalg.norm(vec[w]) for w, *_ in rows])
    X = X - X.mean(0)
    U, S, Vt = np.linalg.svd(X, full_matrices=False)
    P = X @ Vt[:DIMS].T
    P /= np.linalg.norm(P, axis=1, keepdims=True)
    q = np.round(P * 100).astype(int)
    print(f'{len(rows)} words; {DIMS} dimensions keep {100 * (S[:DIMS]**2).sum() / (S**2).sum():.0f}% of the variance')

    cats = list(dict.fromkeys(c for _, c in curated))
    rows_sorted = sorted(range(len(rows)), key=lambda i: rows[i][0])
    out = {
        'note': 'Zipf frequencies from wordfreq (CC BY-SA 4.0). Vectors: PCA of GloVe 6B 100d (PDDL). '
                'Columns: word, category index, letters, syllables, Zipf x100, 16 vector components x100.',
        'categories': cats,
        'words': [[rows[i][0], cats.index(rows[i][1]), len(rows[i][0]), syllables[rows[i][0]],
                   int(round(rows[i][2] * 100)), *[int(v) for v in q[i]]] for i in rows_sorted],
    }
    with open(a.out, 'w', encoding='utf8') as f:
        f.write('{\n "note": ' + json.dumps(out['note']) + ',\n "categories": ' + json.dumps(cats) + ',\n "words": [\n')
        f.write(',\n'.join('  ' + json.dumps(r, separators=(',', ':')) for r in out['words']))
        f.write('\n ]\n}\n')

main()

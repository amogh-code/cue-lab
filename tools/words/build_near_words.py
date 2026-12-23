#!/usr/bin/env python3
"""Lists real things whose names sit one typo away from a pool word.

If someone types "coat" and "goat" was on their list, "coat" must not count as
a misspelt goat. "Clue" for "glue", on the other hand, is surely a typo, since
nobody lists a clue among the objects they saw. So only names of physical
things are kept.

usage: build_near_words.py pool.json WORDNET_DICT_DIR out.json
"""
import collections, json, sys
from wordfreq import zipf_frequency

pool_path, wordnet, out = sys.argv[1:4]
pool = [w[0] for w in json.load(open(pool_path, encoding='utf8'))['words']]
inpool = set(pool)
letters = 'abcdefghijklmnopqrstuvwxyz'

lexname = {}
for line in open(f'{wordnet}/lexnames'):
    p = line.split()
    lexname[p[0]] = p[1]
file_of = {}
for line in open(f'{wordnet}/data.noun', encoding='utf8'):
    if not line.startswith('  '):
        p = line.split(' ', 2)
        file_of[p[0]] = lexname[p[1]]
PHYSICAL = {'noun.animal', 'noun.artifact', 'noun.food', 'noun.plant', 'noun.body', 'noun.object', 'noun.substance'}
things = set()
for line in open(f'{wordnet}/index.noun', encoding='utf8'):
    if line.startswith('  '):
        continue
    p = line.split()
    first_sense = p[4 + int(p[3]) + 2]
    if file_of[first_sense] in PHYSICAL:
        things.add(p[0])
used_as = collections.defaultdict(collections.Counter)
for line in open(f'{wordnet}/cntlist.rev'):
    key, _, count = line.split()
    lemma, rest = key.split('%')
    used_as[lemma][rest[0]] += int(count)

# Slang, names and body waste that WordNet files under animals, artifacts and body.
SKIP = set('ass boob bum butt cock crap crack dick dope dung fag feces hooker lube pee piss poop prick pussy rack semen '
           'cum lsd shit slut smack snot spunk tit turd weed womb'.split())

def edits(w):
    for i in range(len(w) + 1):
        a, b = w[:i], w[i:]
        if b: yield a + b[1:]
        if len(b) > 1: yield a + b[1] + b[0] + b[2:]
        for c in letters:
            if b: yield a + c + b[1:]
            yield a + c + b

near = set()
for w in pool:
    for e in edits(w):
        if len(e) < 3 or e in inpool or e in SKIP or e in (w + 's', w + 'es') or e not in things:
            continue
        c = used_as[e]
        if zipf_frequency(e, 'en') >= 3.2 and c['1'] >= sum(c.values()) - c['1']:
            near.add(e)
near = sorted(near)
print(len(near), 'words')
print(' '.join(near))
json.dump(near, open(out, 'w', encoding='utf8'), separators=(',', ':'))

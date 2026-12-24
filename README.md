# Cue Lab

**Can a place, a tune or a smell bring a memory back?** An open experiment you can take in seven minutes: https://amogh-code.github.io/cue-lab/

![The start page: a cardboard reel with three moving pictures](shots/start.jpg)

Pull the lever and words appear in little 3D worlds. Later, some of those worlds come back. A coin decides which. Then you see what came back with them.

![Six real studies on a scale, three on each side](shots/scale.jpg)

There is also a mind you can pull on, five famous experiments to guess, 16 places to walk into and 16 kinds of music to play. Everything is drawn and played by code in your browser. There are no photos, recordings, language models or servers.

## What is inside

| Part | What it does |
| --- | --- |
| `packages/engine/src/design` | Deals a fair session from one seed, and proves it did |
| `packages/engine/src/words` | 634 picturable nouns and the matching of word lists |
| `packages/engine/src/score` | Marks typed recall, forgiving typos |
| `packages/engine/src/stats` | A bet you may check at any time, an exact coin test, and a hierarchical model with its own sampler |
| `packages/engine/src/mind` | A small memory model fitted to real recall lists |
| `packages/engine/src/cues/place` | 16 places and a WebGL renderer |
| `packages/engine/src/cues/tune` | 16 styles, a composer and a synthesiser |
| `apps/web/index.html` | [Home](https://amogh-code.github.io/cue-lab/): what a cue is, and Start |
| `apps/web/product.html` | [Product](https://amogh-code.github.io/cue-lab/product.html): why the question is open, what you do, what you get |
| `apps/web/about.html` | [About](https://amogh-code.github.io/cue-lab/about.html): our take, why it exists, what it can't do |
| `apps/web/made.html` | [How it's made](https://amogh-code.github.io/cue-lab/made.html): a place drawn live, the checks, the choices, the sources |
| `apps/web/play.html` | [The tool](https://amogh-code.github.io/cue-lab/play.html): the viewer, the test, the mind, the studies and the gallery |
| `data` | Every submitted visit, and the totals |

The engine has no runtime dependencies.

## How it was checked

* **Marking.** 282 typed lists from Vaknin and others (2023): mean difference from their marks 0.15 words a list.
* **Statistics.** On the same data, the paper reports no reliable effect of music (p = .215). Plain arithmetic gives 1.2 more words in 100 with the same music (standard error 0.9). The model gives 1.1 (95% interval -0.9 to 3.0).
* **The made-up mind.** After fitting, it recalls 12.3 words of 32; people recalled 12.5. It matches how far people jump between words (r = 0.98) and where they start (r = 0.96), and matches less well which positions in the list are remembered (r = 0.64).
* **Music.** Every instrument is within 12 cents of its note, and every loop has no click at its seam.
* **The coin.** 3,000 dealt sessions: each side came up equally often, within chance.

* **Smoothness.** 60 frames a second in Chrome on every page and section without 3D, at laptop and phone size. The 3D places draw fewer pixels until they keep up, but have only been timed on a computer with no graphics card (20 to 60 a second).

Not checked: how well it works on real phones, or with a real smell kit in many homes.

## Run it

Node 22.18 or newer.

```
npm install
npm test
npm run build        # writes apps/web/dist
npm run dev          # http://localhost:4173
npm run e2e          # plays the tool and the full test in Chrome, needs Playwright
npm run pages        # tries every control on the other pages at seven screen sizes
npm run pictures     # retakes the site's screenshots by playing it
```

## Data and credits

* Real recall data: Vaknin, D., Raz-Groman, Z., Scheuer, A. and Sadeh, T. (2023), Contextual reinstatement affects semantic organization, *Frontiers in Psychology*, https://doi.org/10.3389/fpsyg.2023.1199039, CC BY 4.0. `data/vaknin-2023-*.json` are summaries derived from its supplement.
* Word frequencies: wordfreq by Robyn Speer, data CC BY-SA 4.0. `packages/engine/src/words/pool.json` is shared under the same licence.
* Word meanings: GloVe vectors by Pennington, Socher and Manning, public domain (PDDL).
* Fonts: Unbounded and Jost, SIL Open Font License.

Code: MIT. Submitted results: public domain (CC0), as the page says when you add yours.

The full plan, written before anyone took part, is in [docs/METHOD.md](docs/METHOD.md).

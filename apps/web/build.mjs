import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build, context } from 'esbuild';
const at = (p) => new URL(p, import.meta.url).pathname, out = process.env.OUT ?? at('dist/');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(at('static'), out, { recursive: true }); cpSync(at('fonts'), out + 'fonts', { recursive: true }); writeFileSync(out + '.nojekyll', '');

/** The parts every page around the tool shares: what a browser and a link preview need, and the strip of slides at the top. */
const PAGES = [['index', './', 'Home', 'harbour'], ['product', 'product.html', 'Product', 'library'], ['about', 'about.html', 'About', 'orchard'], ['made', 'made.html', 'How it&rsquo;s made', 'cavern']];
const head = (css) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="author" content="Amogh Sai Krishnan">
<meta property="og:site_name" content="Cue Lab">
<meta property="og:image" content="https://amogh-code.github.io/cue-lab/card.jpg">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/unbounded.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/jost.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${css}.css">`;
const nav = (here) => `<nav class="tabs" aria-label="Pages">
  <a class="tab-name" href="./">Cue Lab</a>
  <ul>${PAGES.map(([id, href, name, pic]) => `<li><a href="${href}"${id === here ? ' aria-current="page"' : ''}><i><img src="places/${pic}.webp" alt="" width="64" height="40"></i>${name}</a></li>`).join('')}</ul>
  <a class="btn main tab-go" href="play.html" data-go>Start</a>
</nav>`;
const foot = (js) => `<a class="btn main low-go" href="play.html" data-go>Start</a>
<div class="shutter" aria-hidden="true"></div>
<script src="${js}.js" defer></script>
<script src="https://amogh-code.github.io/signature.js" defer></script>`;
for (const page of ['index', 'product', 'about', 'made', 'play', 'how']) writeFileSync(`${out}${page}.html`, readFileSync(at(`${page}.html`), 'utf8').replace(/<!--head (\S+)-->/, (_, css) => head(css)).replace('<!--nav-->', nav(page)).replace(/<!--foot (\S+)-->/, (_, js) => foot(js)));

const options = { entryPoints: { app: at('src/main.ts'), composer: at('src/composer.ts'), start: at('src/start.ts'), product: at('src/product.ts'), about: at('src/about.ts'), made: at('src/made.ts'), style: at('src/style.css'), 'start-page': at('src/start.css'), 'product-page': at('src/product.css'), 'about-page': at('src/about.css'), 'made-page': at('src/made.css') }, outdir: out, bundle: true, minify: !process.argv.includes('--dev'), format: 'iife', target: ['es2022', 'safari16.4'], alias: { '@engine': at('../../packages/engine/src') }, loader: { '.json': 'json' }, external: ['*.woff2', '*.webp'], logLevel: 'info', legalComments: 'none' };
if (process.argv.includes('--serve')) { const c = await context(options); await c.watch(); const s = await c.serve({ servedir: out, port: 4173 }); console.log(`http://localhost:${s.port}`); } else await build(options);

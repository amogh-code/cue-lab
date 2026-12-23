import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build, context } from 'esbuild';
const at = (p) => new URL(p, import.meta.url).pathname, out = at('dist/');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(at('static'), out, { recursive: true }); cpSync(at('fonts'), out + 'fonts', { recursive: true }); for (const page of ['index', 'play', 'how']) cpSync(at(`${page}.html`), `${out}${page}.html`); writeFileSync(out + '.nojekyll', '');
const options = { entryPoints: { app: at('src/main.ts'), composer: at('src/composer.ts'), start: at('src/start.ts'), how: at('src/how.ts'), style: at('src/style.css'), 'start-page': at('src/start.css'), 'how-page': at('src/how.css') }, outdir: out, bundle: true, minify: !process.argv.includes('--dev'), format: 'iife', target: ['es2022', 'safari16.4'], alias: { '@engine': at('../../packages/engine/src') }, loader: { '.json': 'json' }, external: ['*.woff2', '*.webp'], logLevel: 'info', legalComments: 'none' };
if (process.argv.includes('--serve')) { const c = await context(options); await c.watch(); const s = await c.serve({ servedir: out, port: 4173 }); console.log(`http://localhost:${s.port}`); } else await build(options);

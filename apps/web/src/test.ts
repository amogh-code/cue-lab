import { freshId } from '@engine/core/rng.ts';
import { cueAt, planSession, studyTimetable, sums, type RoundPlan, type SessionKey, type SessionPlan } from '@engine/design/plan.ts';
import { PROTOCOL, TIMING, type Modality, type PlaceFamily, type TuneFamily } from '@engine/design/protocol.ts';
import type { SessionRecord } from '@engine/record.ts';
import { h, sleep, swap } from './dom.ts';
import { wordEntry } from './entry.ts';
import { showResult } from './result.ts';
import { clunk, hush, playTune, prepareTune, setSound } from './sound.ts';
import { stage } from './stage.ts';
import { load, nthOf, save } from './store.ts';

export const SCENTS: Record<string, [string, string]> = { coffee: ['Coffee', '#5b3522'], orange: ['Orange peel', '#f59a23'], soap: ['Soap', '#f3b6cf'], clove: ['Cloves', '#7a3b2a'], cardamom: ['Cardamom', '#93b45c'], mint: ['Mint', '#3fb57a'], cinnamon: ['Cinnamon', '#b0602c'], vinegar: ['Vinegar', '#e6d38a'], garlic: ['Garlic', '#f4eedd'], tea: ['Tea leaves', '#3c5a2e'], cumin: ['Cumin', '#a8843c'], chocolate: ['Chocolate', '#4a261c'] };
declare const Amogh: { tuck?(on?: boolean): void } | undefined;
const tuck = (on: boolean) => { try { if (typeof Amogh !== 'undefined') Amogh?.tuck?.(on); } catch { /* the credit stays */ } };
const dash = new URLSearchParams(location.search).get('fast') ? 0.06 : 1; // only for automated checks; such a visit can never be sent

const cup = (id: string) => h('svg:svg', { viewBox: '0 0 80 80', class: 'cup', 'aria-hidden': 'true' }, h('svg:path', { d: 'M12 28h56l-6 38a8 8 0 0 1-8 6H26a8 8 0 0 1-8-6z', fill: '#fff4dc', stroke: '#04292b', 'stroke-width': 3 }), h('svg:ellipse', { cx: 40, cy: 28, rx: 28, ry: 9, fill: SCENTS[id][1], stroke: '#04292b', 'stroke-width': 3 }), h('svg:path', { class: 'steam', d: 'M28 14c-5-5 5-7 0-13M41 14c-5-5 5-7 0-13M54 14c-5-5 5-7 0-13', fill: 'none', stroke: '#04292b', 'stroke-width': 3, 'stroke-linecap': 'round' }));

/** The full experiment, from choosing a sense to the result. */
export async function openTest(pick?: Modality): Promise<void> {
  if (document.body.classList.contains('testing')) return;
  const stop = new AbortController(), { signal } = stop, before = document.activeElement as HTMLElement | null;
  const view = h('div', { class: 'view' }), clock = h('i', { class: 'clock' }), steps = h('div', { class: 'steps' }), foot = h('div', { class: 'under' });
  const quit = h('button', { type: 'button', class: 'quit', 'aria-label': 'Leave the test', on: { click: () => leave() } }, '×');
  /** In the middle of a round, leaving takes a second press, because nothing half done is kept. */
  let watching = false, armed = 0;
  const leave = () => {
    if (!watching || armed) return stop.abort(new Error('left'));
    quit.textContent = 'Leave? Nothing is saved'; quit.classList.add('sure'); armed = window.setTimeout(() => { armed = 0; quit.textContent = '×'; quit.classList.remove('sure'); }, 4500);
  };
  const box = h('div', { class: 'test', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'The real test' }, view, h('div', { class: 'top' }, steps, quit), foot, clock);
  document.body.append(box); document.body.classList.add('testing'); document.querySelector('main')!.toggleAttribute('inert', true); stage.moveTo(box); stage.set(null); tuck(true); quit.focus({ preventScroll: true });
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') leave(); };
  addEventListener('keydown', esc);
  let wake: { release(): Promise<void> } | null = null; try { wake = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null; } catch { /* the screen may sleep */ }

  /** Puts something on the screen and waits until one of its buttons is pressed. */
  const choose = <T>(draw: (done: (x: T) => void) => HTMLElement): Promise<T> => new Promise((ok, no) => { signal.addEventListener('abort', () => no(signal.reason), { once: true }); swap(view, draw(ok)); view.querySelector<HTMLElement>('.main, .btn, .tile')?.focus({ preventScroll: true }); });
  const btn = (text: string, fn: () => void, cls = '') => h('button', { type: 'button', class: `btn ${cls}`, on: { click: fn } }, text);
  /** Plays a tune and asks. True means they heard it, false means they want another kind of cue. */
  async function soundCheck(): Promise<boolean> {
    for (;;) {
      setSound(true); const started = playTune('musicbox', 'hello').then(() => true, () => false);
      const heard = await choose<boolean>((done) => {
        const yes = btn('Yes', () => done(true), 'main'), no = btn('No', () => done(false)), ask = h('h2', { 'aria-live': 'polite' }, 'Putting the record on'); yes.toggleAttribute('disabled', true);
        void started.then((ok) => { ask.textContent = ok ? 'Can you hear this?' : 'The record would not play.'; yes.toggleAttribute('disabled', !ok); if (!ok) no.textContent = 'What now?'; });
        return h('div', { class: 'pick' }, h('div', { class: 'disc spin' }), ask, h('div', { class: 'two' }, yes, no));
      });
      hush(); if (heard) return true;
      if (!await choose<boolean>((done) => h('div', { class: 'pick' }, h('h2', null, 'Turn the volume up.'), h('p', { class: 'small' }, 'On an iPhone, check the silent switch too.'), h('div', { class: 'two' }, btn('Try again', () => done(true), 'main'), btn('Pick something else', () => done(false)))))) return false;
    }
  }
  const count = (ms: number) => { clock.getAnimations().forEach((a) => a.cancel()); clock.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: ms, fill: 'both' }); };
  const uncount = () => clock.getAnimations().forEach((a) => a.cancel());

  try {
    const chooseSense = () => choose<Modality>((done) => h('div', { class: 'pick' }, h('h2', null, 'What should bring it back?'), h('div', { class: 'tiles' },
      ([['place', 'A place', 'Best with this screen'], ['music', 'A tune', 'Turns sound on'], ['smell', 'A smell', 'Needs your kitchen']] as const).map(([m, t, s]) => h('button', { type: 'button', class: `tile ${m}`, on: { click: () => { clunk(); done(m); } } }, art(m), h('b', null, t), h('span', null, s))))));

    let modality = pick ?? await chooseSense();
    while (modality === 'music' && !(await soundCheck())) modality = await chooseSense();

    let scents: string[] | undefined;
    if (modality === 'smell') scents = await choose<string[]>((done) => {
      const on = new Set<string>(), go = btn('These are ready', () => done([...on]), 'main'), check = () => go.toggleAttribute('disabled', on.size !== 2 && on.size !== 4); check();
      return h('div', { class: 'pick' }, h('h2', null, 'Fill two or four cups.'), h('div', { class: 'cups' }, Object.entries(SCENTS).map(([id, [name]]) => h('button', { type: 'button', class: 'cupbtn', 'aria-pressed': 'false', on: { click: (e: Event) => { const b = e.currentTarget as HTMLElement; if (on.has(id)) on.delete(id); else if (on.size < 4) on.add(id); b.setAttribute('aria-pressed', String(on.has(id))); check(); } } }, cup(id), name))),
        h('p', { class: 'small' }, 'Food and soap only. Skip this one if you have asthma or an allergy.'), go);
    });

    const sense: Modality = modality, saved = load(), seed = freshId(), key: SessionKey = { person: saved.person, index: saved.done.length, modality: sense, nth: nthOf(saved, sense), seed, ...(scents ? { scents } : {}) };
    const plan = planSession(key), what = { place: 'places', music: 'tunes', smell: 'smells' }[sense];
    await choose<void>((done) => h('div', { class: 'pick' }, h('h2', null, `${plan.rounds.length} rounds. ${plan.rounds.length * 16} words.`),
      h('ol', { class: 'how' }, h('li', null, howArt('see'), 'See words'), h('li', null, howArt('sum'), 'Do sums'), h('li', null, howArt('type'), 'Type what you remember')),
      h('p', { class: 'small' }, `A coin has already picked which ${what} come back.`, h('code', { title: 'A fingerprint of the coin tosses, fixed before you start' }, plan.seal.slice(0, 12))),
      btn("I'm 18 or over. Start", done, 'main'), h('p', { class: 'small' }, 'About seven minutes. Nothing is sent unless you choose to.')));

    const rec: SessionRecord = { v: PROTOCOL, key, typed: [], sums: [], away: 0, wrote: false, phone: matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600 };
    let hid = 0; const vis = () => { if (document.hidden) hid = performance.now(); else if (hid) { if (watching) rec.away += performance.now() - hid; hid = 0; } };
    document.addEventListener('visibilitychange', vis, { signal });

    for (let r = 0; r < plan.rounds.length; r++) {
      swap(steps, plan.rounds.map((_, i) => h('i', { class: i < r ? 'past' : i === r ? 'now' : '' })));
      if (r) await choose<void>((done) => h('div', { class: 'pick' }, h('h2', null, r === 1 ? 'One down.' : 'Last round.'), btn('Next round', done, 'main')));
      watching = true;
      await study(plan, r); await calc(r); await recall(plan, r);
      watching = false; hush();
    }
    swap(steps); await stage.show(null);
    rec.wrote = await choose<boolean>((done) => h('div', { class: 'pick' }, h('h2', null, 'Did you write any words down?'), h('div', { class: 'two' }, btn('No', () => done(false)), btn('Yes', () => done(true)))));
    if (dash === 1) save(rec);
    box.classList.add('over'); uncount(); swap(foot);
    showResult(view, rec, dash !== 1, () => stop.abort(new Error('again')), () => stop.abort(new Error('left')));
    await new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));

    async function cue(round: RoundPlan, g: number): Promise<void> {
      const c = g < 0 ? null : round.cues[g];
      if (sense === 'place') await stage.show(c ? (c.family as PlaceFamily) : null, c?.seed);
      else if (sense === 'music') { if (c) await playTune(c.family as TuneFamily, c.seed, 0.4); else hush(0.4); }
    }
    async function study(p: SessionPlan, r: number): Promise<void> {
      const round = p.rounds[r], table = studyTimetable(round, sense); let t0 = performance.now(), shift = 0;
      const early = (g: number) => { const c = round.cues[g]; if (!c) return; if (sense === 'music') void prepareTune(c.family as TuneFamily, c.seed); if (sense === 'place') stage.prepare(c.family as PlaceFamily, c.seed); };
      if (sense === 'music') round.cues.forEach((_, g) => early(g));
      early(0); await sleep(400, signal); t0 = performance.now();
      swap(foot, h('div', { class: 'rate' }, (['Nasty', 'Nice'] as const).map((t, i) => h('button', { type: 'button', class: 'btn', on: { click: (e: Event) => tap(e.currentTarget as HTMLElement) }, 'data-k': i ? 'ArrowRight' : 'ArrowLeft', 'data-key': i ? '→' : '←' }, t))));
      const tap = (b: HTMLElement) => { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 260); }, keys = (e: KeyboardEvent) => { const b = foot.querySelector<HTMLElement>(`[data-k=${e.key}]`); if (b) tap(b); };
      addEventListener('keydown', keys); foot.classList.add('wait');
      try {
        for (const s of table) {
          await sleep(Math.max(0, s.at * dash + t0 + shift - performance.now()), signal);
          if (s.type === 'lead') {
            foot.classList.add('wait'); swap(view); const began = performance.now(); await cue(round, s.group);
            if (sense === 'smell' && round.cues[s.group]) { const id = round.cues[s.group]!.family; swap(view, h('div', { class: 'pick sniff' }, cup(id), h('h2', null, `Smell the ${SCENTS[id][0].toLowerCase()}.`), h('p', { class: 'small' }, 'Keep it under your nose until the next cup.'))); }
            const late = performance.now() - began - 1200; if (late > 0) shift += late; // a slow machine still gets its full look at the place
          } else {
            foot.classList.remove('wait'); swap(view, h('div', { class: 'plate' }, s.text));
            if (s.slot === round.groups[s.group].length - 1) setTimeout(() => { if (!signal.aborted) early(s.group + 1); }, 1200 * dash);
          }
        }
        await sleep(TIMING.wordMs * dash, signal);
      } finally { removeEventListener('keydown', keys); foot.classList.remove('wait'); swap(foot); }
    }
    async function calc(r: number): Promise<void> {
      hush(); swap(view); await stage.show(null); const list = sums(seed, r); let n = 0, right = 0, i = 0; count(TIMING.sumsMs * dash);
      const line = h('b'), mark = (yes: boolean, b?: HTMLElement) => { n++; const ok = list[i].correct === yes; if (ok) right++; b?.classList.add(ok ? 'yes' : 'no'); setTimeout(() => b?.classList.remove('yes', 'no'), 200); i++; line.textContent = list[i].text; };
      line.textContent = list[0].text;
      const bs = ['True', 'False'].map((t, k) => h('button', { type: 'button', class: 'btn', 'data-key': k ? '→' : '←', on: { click: (e: Event) => mark(k === 0, e.currentTarget as HTMLElement) } }, t));
      swap(view, h('div', { class: 'sum' }, line, h('div', { class: 'two' }, bs)));
      const keys = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') mark(true, bs[0]); if (e.key === 'ArrowRight') mark(false, bs[1]); }; addEventListener('keydown', keys);
      try { await sleep(TIMING.sumsMs * dash, signal); } finally { removeEventListener('keydown', keys); uncount(); }
      rec.sums.push([n, right]);
    }
    async function recall(p: SessionPlan, r: number): Promise<void> {
      const round = p.rounds[r], entry = wordEntry(() => round.groups.flat()), ms = TIMING.recallMs * dash, note = h('p', { class: 'say' }, 'Any word from this round, in any order.');
      swap(view, h('div', { class: 'ask high' }, note, entry.el)); entry.field.focus({ preventScroll: true }); count(ms); entry.start(); const t0 = performance.now(); let g = -2;
      while (performance.now() - t0 < ms) {
        const now = cueAt(round, (performance.now() - t0) / dash);
        if (now !== g) { g = now; void cue(round, g); if (sense === 'smell') note.textContent = g < 0 ? 'Put the cups away. Any word, in any order.' : `Smell the ${SCENTS[round.cues[g]!.family][0].toLowerCase()} while you type.`; }
        await sleep(100, signal);
      }
      entry.flush(); rec.typed.push(entry.typed.slice(0, 80)); uncount(); swap(view); await stage.show(null);
    }
  } catch (e) {
    if (!signal.aborted) {
      console.error(e); watching = false; hush(); uncount(); swap(foot); swap(steps); stage.set(null);
      try { await choose<void>((done) => h('div', { class: 'pick' }, h('h2', null, 'Something broke.'), h('p', { class: 'small' }, 'This visit was not saved.'), btn('Start again', () => { stop.abort(new Error('again')); done(); }, 'main'))); } catch { /* they left */ }
    }
    const again = (signal.reason as Error | undefined)?.message === 'again';
    void close(); if (again) setTimeout(() => void openTest(), 60); return;
  }
  function close(): void { hush(); tuck(false); void wake?.release(); removeEventListener('keydown', esc); document.body.classList.remove('testing'); document.querySelector('main')!.removeAttribute('inert'); box.remove(); before?.focus({ preventScroll: true }); dispatchEvent(new Event('lab-closed')); }
}

const art = (m: Modality) => (m === 'place' ? h('img', { src: 'places/fungi.webp', alt: '' }) : m === 'music' ? h('div', { class: 'discpic' }, h('div', { class: 'disc' })) : h('div', { class: 'cuppic' }, cup('orange')));
const howArt = (k: 'see' | 'sum' | 'type') => h('span', { class: `howart ${k}` }, k === 'see' ? [h('img', { src: 'places/harbour.webp', alt: '' }), h('em', null, 'kite')] : k === 'sum' ? '7+2' : h('u', null, 'kit'));

import type { Typed } from '@engine/score/recall.ts';
import { normalise, splitEntry } from '@engine/score/recall.ts';
import { h } from './dom.ts';

export interface Entry { el: HTMLElement; typed: Typed[]; field: HTMLInputElement; onadd: ((texts: string[]) => void) | null; /** Enter in an empty box. */ onempty: (() => void) | null; clear(): void; flush(): void; start(): void }

/** A box for typing remembered words. Each word becomes a chip when you press Enter, space or comma. */
export function wordEntry(words: () => readonly string[], hint = 'Type a word'): Entry {
  const field = h('input', { type: 'text', class: 'field', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'enter', maxlength: 60, placeholder: hint, 'aria-label': hint }) as HTMLInputElement;
  const chips = h('div', { class: 'chips', 'aria-live': 'polite' });
  let t0 = performance.now();
  const api: Entry = {
    el: h('form', { class: 'entry', on: { submit: (e: Event) => { e.preventDefault(); if (field.value.trim()) add(); else api.onempty?.(); } } }, h('div', { class: 'bar' }, field, h('button', { type: 'submit', class: 'plus', 'aria-label': 'Add word' }, '+')), chips),
    typed: [], field, onadd: null, onempty: null, clear() { api.typed = []; chips.replaceChildren(); field.value = ''; }, flush: () => add(), start() { t0 = performance.now(); },
  };
  function add(): void {
    const raw = field.value; field.value = '';
    const parts = splitEntry(raw, words()).map((p) => p.trim()).filter((p) => normalise(p)); if (!parts.length) return;
    for (const text of parts) { api.typed.push({ text: text.slice(0, 60), at: Math.round(performance.now() - t0) }); chips.prepend(h('span', { class: 'chip' }, text)); }
    api.onadd?.(parts); field.focus({ preventScroll: true });
  }
  // No studied word holds a space, so a space ends a word.
  field.addEventListener('input', () => { if (/[\s,;]$/.test(field.value) && field.value.trim()) add(); });
  return api;
}

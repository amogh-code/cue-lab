// Kept apart from store.ts, which would pull the whole engine onto a page of text.
const KEY = 'cue-lab-1', $ = (id: string) => document.getElementById(id)!, erase = $('erase');
let n = 0; try { n = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as { done?: unknown[] }).done?.length ?? 0; } catch { /* nothing kept */ }
if (n) { erase.textContent = `Erase my ${n === 1 ? 'visit' : `${n} visits`} from this browser`; erase.removeAttribute('disabled'); }
erase.addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } erase.textContent = 'Erased'; erase.setAttribute('disabled', ''); });

fetch('https://raw.githubusercontent.com/amogh-code/cue-lab/main/data/results.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((p: { sessions: number }) => {
  $('count').textContent = String(p.sessions); $('count-say').textContent = `${p.sessions === 1 ? 'visit' : 'visits'} counted so far. ${p.sessions < 300 ? 'Far too few to say' : 'The answer to'} whether cues help the people who come here${p.sessions < 300 ? '.' : ' is on the scoreboard.'}`;
}).catch(() => { /* The question mark is still true. */ });

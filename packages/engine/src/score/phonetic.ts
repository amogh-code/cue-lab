/**
 * A rough key for how an English word sounds, so "nekless" can find "necklace".
 * Only used to rescue spellings that are too many letters out to be typos.
 */
export function soundKey(input: string): string {
  let s = input.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';
  const rules: [RegExp, string][] = [
    [/^kn|^gn|^pn/, 'n'], [/^wr/, 'r'], [/^ps/, 's'], [/^wh/, 'w'], [/^x/, 's'],
    [/mb$/, 'm'], [/mn$/, 'm'],
    [/tch/g, 'C'], [/sch/g, 'sk'], [/ch/g, 'C'], [/sh/g, 'S'], [/sion|tion|cean/g, 'Sn'], [/cia|sia|tia/g, 'S'],
    [/th/g, 'T'], [/ph/g, 'f'], [/ough$/, ''], [/augh|ough/g, 'f'], [/gh(?=[aeiou])/g, 'k'], [/gh/g, ''],
    [/dge|dgi/g, 'J'], [/ck|cq|kk/g, 'k'], [/qu/g, 'k'], [/x/g, 'ks'],
    [/c(?=[eiy])/g, 's'], [/c/g, 'k'], [/g(?=[eiy])/g, 'J'], [/j/g, 'J'],
    [/z/g, 's'], [/v/g, 'f'], [/d(?=$)/g, 't'], [/q/g, 'k'], [/g/g, 'k'],
    [/(.)\1+/g, '$1'],
  ];
  for (const [from, to] of rules) s = s.replace(from, to);
  const first = /^[aeiouy]/.test(s) ? 'A' : '';
  return first + s.replace(/[aeiouhwy]/g, '').replace(/(.)\1+/g, '$1');
}

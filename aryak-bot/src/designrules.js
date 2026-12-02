// The owner's locked rules for a design (02/12): checked by code, not only asked of the designer. A broken rule goes back to her with its
// fault; a design that still breaks one is not sent.
import fs from 'node:fs';

let CLASSES = null;
/** A film's light value and kind: { value: 'dark'|'mid'|'light', solid }, or null for a code the list does not know yet. */
export function filmClass(code) {
  if (!CLASSES) { try { CLASSES = JSON.parse(fs.readFileSync(new URL('./filmclass.json', import.meta.url), 'utf8')); } catch { CLASSES = {}; } }
  const c = CLASSES[code];
  return c ? { value: c[0], solid: c[1] === 'solid colour', kind: c[1] } : null;
}

const VALUES = ['dark', 'mid', 'light'];
/** Can one dark, one mid and one light film, at most one of them wood or stone, be chosen from [codes] with every code of [must] kept in mind? */
export function canBalance(codes, { must = '', classOf = filmClass } = {}) {
  const m = must ? classOf(must) : null;
  let onlyGrain = 0;
  for (const v of VALUES) {
    const here = m?.value === v ? [m] : codes.map(classOf).filter((c) => c?.value === v);
    if (!here.length) return false;
    if (!here.some((c) => c.solid)) onlyGrain += 1;
  }
  return onlyGrain <= 1;
}

const FLAT = /\b(work\s?-?tops?|counter\s?-?tops?|(?:island|table|desk|bench|shelf|vanity)\s?-?tops?|floors?|flooring|ceilings?|back\s?-?splash(?:es)?)\b/i;
/** The broken rules of a design, each as an instruction for the designer. named: the owner chose these films himself, so the balance is his. */
export function ruleFaults({ films, want = 3, fresh = null, named = [], classOf = filmClass }) {
  const out = [];
  if (films.length !== want) out.push(`choose exactly ${want} films from the list (${films.length} were usable)`);
  const cls = films.map((f) => classOf(f.code));
  if (films.length > 1 && cls.every(Boolean) && named.length < 2) {
    const values = cls.map((c) => c.value);
    if (new Set(values).size !== values.length) out.push(films.length === 3 ? `one film must be dark, one mid and one light (now: ${values.join(', ')})` : `the two films must differ in light value (now: ${values.join(', ')})`);
    const grain = films.filter((f, i) => !cls[i].solid).map((f) => f.code);
    if (grain.length > 1) out.push(`at most one wood or stone film beside solid colours (now: ${grain.join(', ')})`);
  }
  if (fresh?.length && !named.length && !films.some((f) => fresh.includes(f.code))) out.push('use at least one film that has not been shown in this round');
  const where = films.map((f) => String(f.where || '').toLowerCase().replace(/\s+/g, ' ').trim());
  where.forEach((w, i) => { if (FLAT.test(w.replace(/floor[\s-]+to[\s-]+ceiling/g, ''))) out.push(`film ${films[i].code} is on «${w}»: films go only on vertical fronts (doors, drawers, island sides, wall panels)`); });
  if (where.filter(Boolean).length > 1 && new Set(where).size !== where.length) out.push('each film needs its own surface');
  return out;
}

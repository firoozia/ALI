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

/** The words of a film's name that say what it is, finish words left out: «Petrol blue solid» and «Petrol blue» are one name. */
const FINISH = /\b(solid|matte?|super|high|gloss(?:y)?|colou?r|plain|uni|textured?|decorative|film|finish)\b/gi;
export const nameWords = (name) => String(name || '').toLowerCase().replace(FINISH, ' ').split(/[^a-z0-9]+/).filter(Boolean); // «decorative film» (no name yet) has no words, so it is never a twin
/** Two films of one name (the owner, 07/12: «petrol blue» twice in one design): the same words, or every word of the shorter name (two words
 * at least) inside the longer one («Greige oak» and «Whitewashed greige oak»). «Light grey» and «Dark grey» are two names. */
export function sameName(a, b) {
  const x = nameWords(a); const y = nameWords(b);
  if (!x.length || !y.length) return false;
  const [s, l] = x.length <= y.length ? [x, y] : [y, x];
  if (s.length === l.length) return s.every((w) => l.includes(w)) && l.every((w) => s.includes(w));
  return s.length >= 2 && s.every((w) => l.includes(w));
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

/** The balance, told to the designer before she chooses (03/12: she only heard it after a mistake, and three mistakes ended the design). */
export const balanceLine = (want = 3) => (want === 2
  ? 'Exactly two films of different light value (each film is marked dark, mid or light); at most one of them wood or stone, the other a solid colour.'
  : 'Exactly three films: one marked dark, one marked mid and one marked light. At most ONE of the three is wood or stone; the other two are marked solid colour.');

/** Her broken choice, put right by code (03/12): the films that fit are kept in her order (the owner's own first), and for each light value
 * still missing the solids she may choose from. { keep: [codes], need: [{ value, codes }] }, or null when the list cannot give it. */
export function mendChoice({ codes, pool, fresh = [], named = [], want = 3, classOf = filmClass, nameOf = () => '' }) {
  const keep = []; const values = new Set(); let grain = false;
  const twin = (k) => keep.some((x) => sameName(nameOf(x), nameOf(k))); // never a second film of one name (07/12)
  for (const k of [...codes.filter((c) => named.includes(c)), ...codes.filter((c) => !named.includes(c))]) {
    const c = classOf(k);
    if (!c || keep.length === want || values.has(c.value) || (!c.solid && grain) || twin(k)) continue;
    keep.push(k); values.add(c.value); grain = grain || !c.solid;
  }
  const need = [];
  for (const value of VALUES.filter((v) => !values.has(v)).slice(0, want - keep.length)) {
    const here = pool.filter((k) => !keep.includes(k) && classOf(k)?.value === value && !twin(k));
    const solids = here.filter((k) => classOf(k).solid);
    const unseen = solids.filter((k) => fresh.includes(k));
    const woods = grain ? [] : here.filter((k) => !classOf(k).solid && fresh.includes(k)); // only woods left unseen: one of them, before a solid comes back
    const codes = unseen.length ? unseen : woods.length ? woods : solids;
    if (!codes.length) return null;
    grain = grain || codes === woods;
    need.push({ value, codes });
  }
  return { keep, need };
}

/** A surface the camera sees only through glass or deep inside (05/12: 1818 on «the back panels and drawer fronts inside the glass display bays»
 * kept the brown of the photo's bays, and the hand touched the glass). Only the surface itself: «doors beside the glass bays» and «wall panels
 * behind the bed» stay allowed (05/12: the first rule refused the doors beside the bays three times). */
const HIDDEN = /\b((?:behind|inside|within|through|in) (?:the )?(?:\w+ ){0,2}(?:glass|glazed|display|vitrines?|bays?|niches?|shelves|shelving)|glass (?:doors?|fronts?|panels?)|glazed|back\s?-?panels?|insides? of)\b/i;
/** A surface too small to carry a film in a video (05/12: «the island plinth base and the slim side panel», «two narrow door panels»: the
 * close-ups showed panels the room did not have). A film covers a large front: tall doors, the island, a whole wall. */
const NARROW = /\b(narrow|thin|strips?|plinths?|kick\s?-?boards?|toe\s?-?kicks?|skirting|fillers?|trims?|edgings?|frames? around)\b/i;
const FLAT =/\b(work\s?-?tops?|counter\s?-?tops?|(?:island|table|desk|bench|shelf|vanity)\s?-?tops?|floors?|flooring|ceilings?|back\s?-?splash(?:es)?)\b/i;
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
  if (named.length < 2) {
    for (let i = 0; i < films.length; i++) for (let j = i + 1; j < films.length; j++) {
      if (sameName(films[i].name, films[j].name)) out.push(`films ${films[i].code} («${films[i].name}») and ${films[j].code} («${films[j].name}») have one name: never two films of one name in a design, choose films with different names`);
    }
  }
  if (fresh?.length && !named.length && !films.some((f) => fresh.includes(f.code))) out.push('use at least one film that has not been shown in this round');
  const where = films.map((f) => String(f.where || '').toLowerCase().replace(/\s+/g, ' ').trim());
  where.forEach((w, i) => { if (FLAT.test(w.replace(/floor[\s-]+to[\s-]+ceiling/g, ''))) out.push(`film ${films[i].code} is on «${w}»: films go only on vertical fronts (doors, drawers, island sides, wall panels)`); });
  where.forEach((w, i) => { if (HIDDEN.test(w)) out.push(`film ${films[i].code} is on «${w}»: films go only on open fronts the camera sees directly, never behind glass, inside a display bay or niche, or on a back panel`); });
  where.forEach((w, i) => { if (NARROW.test(w)) out.push(`film ${films[i].code} is on «${w}»: a film goes only on a large front clearly seen in the room view (tall doors, the island, a whole wall), never a narrow panel, strip, plinth or trim`); });
  if (where.filter(Boolean).length > 1 && new Set(where).size !== where.length) out.push('each film needs its own surface');
  return out;
}

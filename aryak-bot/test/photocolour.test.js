import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geminiPhotoTemplate, geminiTemplate, greyPhoto, isGreyBase } from '../src/social.js';
import { ruleFaults } from '../src/designrules.js';

const sharp = (await import('sharp')).default;
// the closet video of 05/12: 229 greige and 1818 dark grey came out brown, the colours of the owner's photo; 112 ash stayed right
const films = [
  { code: '229', name: 'Greige', where: 'tall wardrobe doors', words: 'Light-medium stone-greige solid', tone: { hex: '#AFABA2' } },
  { code: '112', name: 'Pale ash', look: 'ash wood grain', where: 'mirror pillars', words: 'Pale biscuit-greige ash', tone: { hex: '#C8B9A6' } },
  { code: '1818', name: 'Taupe grey', where: 'island drawer fronts', words: 'Dark muted taupe-grey solid', tone: { hex: '#57544D' } },
];

test('a grey-based solid is told its grey undertone; a wood or a coloured film is not', () => {
  assert.deepEqual(films.map(isGreyBase), [true, false, true]);
  assert.equal(isGreyBase({ name: 'Petrol blue', tone: { hex: '#20373F' } }), false);
  assert.equal(isGreyBase({ name: 'Ivory', tone: { hex: '#F3EFE2' } }), false);
  const p = geminiPhotoTemplate({ room: 'walk-in closet', films });
  assert.match(p, /- Image 3 \(Dark muted taupe-grey solid\) ONLY on the island drawer fronts; a grey undertone exactly as Image 3, never brown, tan or yellow\./);
  assert.match(p, /- Image 1 \([^)]*\) ONLY on the tall wardrobe doors; brightly lit, as light as Image 1, never darker or yellower; a grey undertone exactly as Image 1, never brown/);
  assert.match(p, /- Image 2 \(Pale biscuit-greige ash\) ONLY on the mirror pillars; brightly lit[^;\n]*\.\n/);
  assert.match(geminiTemplate({ room: 'kitchen', films }), /ONLY on the island drawer fronts: dark, yet clearly lighter than a black line; a pure grey undertone exactly as in the image\./);
});

test('the photo goes to Gemini in black and white, and the prompt says why; the hand touches the film, never glass', async () => {
  const p = geminiPhotoTemplate({ room: 'walk-in closet', films });
  assert.match(p, /Image 4 gives only ideas and is never shown itself\. Take no colour from it \(it is black and white on purpose\): every front is repainted in Images 1 to 3\./);
  assert.match(p, /never behind glass or inside a lit display bay/);
  assert.match(p, /a designer's hand touching the film itself on each matte front, never glass/);
  const brown = await sharp({ create: { width: 40, height: 30, channels: 3, background: { r: 120, g: 80, b: 40 } } }).jpeg().toBuffer();
  const g = await greyPhoto(brown);
  const { channels } = await sharp(g).stats();
  const means = channels.slice(0, 3).map((c) => Math.round(c.mean));
  assert.ok(Math.max(...means) - Math.min(...means) <= 1, `grey: ${means}`);
  assert.deepEqual([(await sharp(g).metadata()).width, (await sharp(g).metadata()).height], [40, 30]);
});

test('a film behind glass or inside a display bay goes back to the designer; a wall behind the bed does not', () => {
  const f = (where) => [{ code: '1818', where }];
  for (const w of ['the back panels and drawer fronts inside the glass display bays', 'glazed tall doors', 'back panels of the open shelving', 'drawer fronts inside the lit niches', 'shelf backs behind the smoked glass', 'glass doors of the display'])
    assert.ok(ruleFaults({ films: f(w), want: 1 }).some((x) => /never behind glass/.test(x)), w);
  // 05/12 live: the doors beside the bays were refused three times and no design came
  for (const w of ['the wall panels behind the bed', 'tall wardrobe doors', 'island drawer fronts and sides', 'the central feature wall with arched niches',
    'tall wardrobe doors beside the glass bays and vanity drawer fronts', 'solid tall wardrobe doors on the right of the glass bays and the island drawer fronts and side panel', 'the frame around the glass display cabinets'])
    assert.ok(!ruleFaults({ films: f(w), want: 1 }).some((x) => /never behind glass/.test(x)), w);
});

test('«with 229, 112 and 1818»: the word before a code is not glued to it (05/12: 1818 was lost and the designer chose another film)', async () => {
  const fs = await import('node:fs'); const os = await import('node:os'); const path = await import('node:path');
  const { SocialDesk, SocialStore } = await import('../src/social.js');
  const cat = fs.mkdtempSync(path.join(os.tmpdir(), 'codes-'));
  fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify(Object.fromEntries(['229', '112', '1818', 'HZ803'].map((c) => [c, { file: `${c}.jpg`, catalogue: 'T', name: c }]))));
  for (const c of ['229', '112', '1818', 'HZ803']) fs.writeFileSync(path.join(cat, `${c}.jpg`), await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).jpeg().toBuffer());
  const d = new SocialDesk({ client: { hasFb: false, hasIg: false }, store: new SocialStore(''), catalogDir: cat, cfg: {}, imager: { enabled: false }, write: async () => '' });
  assert.deepEqual(d.codesIn('The same walk-in closet again, with films 229, 112 and 1818.').map((x) => x.code), ['229', '112', '1818']);
  assert.deepEqual(d.codesIn('HZ803 and hz 803').map((x) => x.code), ['HZ803']);
});

test('every film is seen in the room first and its close view is one move into it (05/12: two close-ups showed panels the room did not have)', () => {
  const p = geminiPhotoTemplate({ room: 'walk-in closet', films });
  assert.match(p, /0:00-0:04 slow push-in on the whole dressed room, all 3 films clearly seen in place, each on its own surface, no text\./);
  assert.match(p, /0:04-0:11 three close views, one per film: each one continuous move from the room view into that front, no cut: a front seen at 0:00, never a new panel;/);
  assert.match(geminiPhotoTemplate({ room: 'kitchen', films: films.slice(0, 1) }), /the film clearly seen in place/);
  const f = (where) => [{ code: '1818', where }];
  for (const w of ['the island plinth base and the slim side panel of the dressing table', 'the two narrow flush door panels beside the glass bays', 'a thin strip above the doors', 'the toe-kick'])
    assert.ok(ruleFaults({ films: f(w), want: 1 }).some((x) => /large front clearly seen/.test(x)), w);
  for (const w of ['tall wardrobe doors on the right wall', 'the drawer fronts and curved end of the island', 'the tall wall panels framing the mirror', 'tall doors with slim handles'])
    assert.ok(!ruleFaults({ films: f(w), want: 1 }).some((x) => /large front clearly seen/.test(x)), w);
});

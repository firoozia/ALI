import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SocialDesk, SocialStore, geminiPhotoTemplate } from '../src/social.js';

const sharp = (await import('sharp')).default;
const films = [{ code: 'HZ825', name: 'Petrol blue', where: 'tall wardrobe doors', words: 'Very dark petrol', tone: { hex: '#20373F' } }, { code: 'HZ822', name: 'Taupe grey matt', where: 'wall panels', words: 'Taupe', tone: { hex: '#858175' } }, { code: 'HZ818', name: 'Ivory cream', where: 'upper doors', words: 'Pale ivory', tone: { hex: '#F3EFE2' } }];

test('a design from his photo (the owner, 02/12): Gemini sees the photo and designs; the prompt says only the films, the labels and the ending', () => {
  const p = geminiPhotoTemplate({ room: 'master bedroom', films });
  assert.match(p, /^Image 4 is the room to follow \(ignore any phone screen[\s\S]*as a master bedroom in a luxury Dubai villa[\s\S]*You are the designer/);
  assert.match(p, /- Image 1 \(Very dark petrol\) ONLY on the tall wardrobe doors\.\n/);
  assert.match(p, /- Image 3 \(Pale ivory\) ONLY on the upper doors; brightly lit, as light as Image 3, never darker or yellower\./, 'a light film gets light, the dark one does not');
  assert.match(p, /"HZ825" "PETROL BLUE", then "HZ822" "TAUPE GREY", then "HZ818" "IVORY CREAM"/);
  assert.match(p, /return to the exact first shot of 0:00[\s\S]*"\+971 55 769 9100"[\s\S]*in front of the tall wardrobe doors/, 'the first room again, the number on the darkest film');
  assert.match(p, /never tilted or painted on the furniture/); assert.match(p, /Image 4 gives only ideas and is never shown itself\. Take no colour from it \(it is black and white on purpose\): every front is repainted/);
  assert.match(p, /says only "Petrol blue\.", "Taupe grey\.", "Ivory cream\." and at the end "Ah-ree-ak\. Premium surface films\."/);
  assert.ok(p.split(/\s+/).length < 480, 'short: Gemini keeps room to design');
  assert.doesNotMatch(p, /\b(warm|golden|amber)\b|minimal|on line 1/i);
  const c = geminiPhotoTemplate({ room: 'kitchen', films: films.slice(0, 2), clean: true });
  assert.match(c, /^Image 3 is the room/); assert.match(c, /two close views, one per film/);
  assert.doesNotMatch(c, /HZ825|ARYAK|\+971|Ah-ree-ak/);
  assert.match(geminiPhotoTemplate({ room: 'kitchen', films, person: true }), /PERSON: one elegant woman[\s\S]*In the final shot/);
});

test('«طرح» from a photo gives the samples, then the photo itself, and the short prompt; without a photo nothing changes', async () => {
  const cat = fs.mkdtempSync(path.join(os.tmpdir(), 'photo-'));
  const codes = ['HZ825', 'HZ822', 'HZ818'];
  fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify(Object.fromEntries(codes.map((c) => [c, { file: `${c}.jpg`, catalogue: 'T', look: c, name: `Film ${c}` }]))));
  for (const [i, c] of codes.entries()) fs.writeFileSync(path.join(cat, `${c}.jpg`), await sharp({ create: { width: 60, height: 60, channels: 3, background: { r: 30 + i * 90, g: 40 + i * 90, b: 50 + i * 80 } } }).jpeg().toBuffer());
  const d = new SocialDesk({ client: { hasFb: false, hasIg: false }, store: new SocialStore(''), catalogDir: cat, cfg: { designMode: 'gemini' }, imager: { enabled: false },
    write: async (r) => (r.kind === 'design-plan' ? JSON.stringify({ title_fa: 'طرح', room: r.image ? 'bedroom' : 'Villa majlis', scene: 'A bedroom.', parts: films.map((f) => ({ code: f.code, where: f.where })) }) : '[]') });
  d.ensureNames = async () => 0; d.researchTrends = async () => 0;
  const photo = Buffer.from('PHOTO');
  const r = await d.draftDesign({ inspiration: { image: photo, mime: 'image/jpeg' } });
  assert.equal(r.swatches.length, 4);
  assert.equal(r.swatches[3].image, photo); assert.equal(`${r.swatches[3].code} ${r.swatches[3].name}`, 'عکس رفرنس شما (تصویر 4، آخر از همه)');
  assert.match(r.prompt, /^Image 4 is the room to follow/);
  assert.match(r.text, /از روی عکس شما[\s\S]*3 نمونه‌رنگ و بعد از آن‌ها عکس رفرنس[\s\S]*امتحان کن/);
  assert.deepEqual(d.store.d.geminiLast.codes, codes);
  const plain = await d.draftDesign({});
  assert.equal(plain.swatches.length, 3); assert.match(plain.prompt, /^Photorealistic architectural showcase/);
});

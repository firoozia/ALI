import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOMS, ROOM_SEQ, STYLES, countTurn, nextTurn, roomKey, styleKey, styleLine } from '../src/roomround.js';
import { SocialDesk, SocialStore } from '../src/social.js';

const sharp = (await import('sharp')).default;
const run = (d, n, opt = {}) => Array.from({ length: n }, () => { const t = nextTurn(d, opt); countTurn(d, { room: ROOMS[t.room].en, style: t.style }); return t; });

test('no room comes back before every room was shown (the owner, 12/12), and no room meets the same style again', () => {
  const d = {};
  const t = run(d, 198);
  assert.equal(ROOM_SEQ.length, 22); assert.deepEqual(new Set(ROOM_SEQ), new Set(Object.keys(ROOMS)));
  for (let i = 0; i < 198; i += 22) assert.equal(new Set(t.slice(i, i + 22).map((x) => x.room)).size, 22, `round ${i / 22 + 1}`);
  for (let i = 1; i < 198; i++) { assert.notEqual(t[i].room, t[i - 1].room, `design ${i}`); assert.notEqual(t[i].style, t[i - 1].style); }
  assert.equal(new Set(t.slice(0, 9).map((x) => x.style)).size, 9);
  assert.equal(new Set(t.map((x) => `${x.room}+${x.style}`)).size, 198, 'every room with every style once');
});

test('the round of before 12/12 goes on with the rooms its designs showed', () => {
  const d = { designs: ['Villa majlis', 'Villa kitchen', 'Home office', 'Villa kitchen', 'A showroom'].map((room) => ({ room })), roomRound: { n: 3, used: ['bath', 'other'], last: 'kitchen', other: 2, styleN: 1, styles: ['arabic'], lastStyle: 'arabic' } };
  assert.equal(nextTurn(d).room, 'tv');
  assert.deepEqual(d.roomRound.used, ['bath', 'majlis', 'kitchen', 'office']); assert.equal(d.roomRound.n, 3);
  countTurn(d, { room: ROOMS.tv.en }); d.designs.push({ room: 'Walk-in closet' });
  assert.deepEqual(d.roomRound.used.slice(4), ['tv'], 'the designs are read once only');
});

test('his words come first and count; words the program does not know are never forced', () => {
  const d = {};
  assert.deepEqual(nextTurn(d, { note: 'مجلس عربی' }), { room: 'majlis', style: 'arabic', sure: true });
  assert.equal(nextTurn(d, { note: 'اتاق خواب کودک' }).room, 'kids');
  assert.equal(nextTurn(d, { note: 'اشپزخانه' }).room, 'kitchen');
  assert.equal(nextTurn(d, { note: 'كمد ايتاليايي' }).room, 'bedroom'); assert.equal(nextTurn(d, { note: 'كمد ايتاليايي' }).style, 'italian');
  assert.equal(nextTurn(d, { note: 'رستوران دنج' }).sure, false);
  assert.equal(nextTurn(d, { note: '504 و HZ818' }).sure, true, 'only codes: the round holds');
  assert.equal(nextTurn(d, { note: 'آشپزخانه مدرن' }).style, '', 'his own style word: no other style over it');
  countTurn(d, { room: 'Villa kitchen', style: 'arabic' });
  const t = run(d, 9);
  assert.ok(!t.some((x) => x.room === 'kitchen'), 'the one he asked for is the one of this round');
  assert.ok(!t.slice(0, 8).some((x) => x.style === 'arabic'));
});

test('a photo decides its own room and style; a room he asks for too often never stops the round; a before and after is a real renovation', () => {
  const d = {};
  assert.deepEqual(nextTurn(d, { photo: true }), { room: '', style: '', sure: false });
  for (let i = 0; i < 6; i++) countTurn(d, { room: 'Open kitchen' });
  assert.equal(d.roomRound.used.length, 1); assert.equal(d.roomRound.lastStyle, '');
  assert.notEqual(nextTurn(d).room, 'kitchen');
  run(d, 21); assert.equal(d.roomRound.n, 2);
  const only = { roomRound: { n: 1, used: ROOM_SEQ.filter((k) => k !== 'kitchen'), last: 'kitchen', styleN: 1, styles: [], lastStyle: '' } };
  assert.notEqual(nextTurn(only).room, 'kitchen');
  assert.equal(nextTurn({}, { pillar: 'transform' }).room, 'kitchen');
  assert.equal(nextTurn({ designs: [{ room: 'Villa majlis with a wall' }] }).room, 'kitchen', 'the last design of before the round is not repeated');
  assert.equal(countTurn({}, { room: 'A showroom', style: '' }), '');
});

test('the first room named is the room', () => {
  for (const [t, k] of [['Master bedroom with a full-height wardrobe wall', 'bedroom'], ['Walk-in closet in a master bedroom', 'closet'], ['Kids bedroom', 'kids'], ['Villa kitchen open to the majlis', 'kitchen'], ['Living room with a full-height TV wall', 'tv'], ['Master bathroom', 'bath'], ['Hotel suite bedroom', 'hotel'], ['Dining room with a wall sideboard', 'dining'], ['Reception lobby with a desk', 'reception'], ['سالن زیبایی', 'salon'], ['سالن پذیرایی', 'tv'], ['Majlis with a coffee table', 'majlis'], ['A coffee table', ''], ['A shop', '']]) assert.equal(roomKey(t), k, t);
  for (const [k, r] of Object.entries(ROOMS)) { assert.equal(roomKey(r.en), k); assert.equal(roomKey(r.fa), k); }
  for (const [k, s] of Object.entries(STYLES)) { assert.equal(styleKey(s.en), k, s.en); assert.doesNotMatch(styleLine(k), /\b(warm|golden|amber|walnut|oak|beige|white)\b/i); }
});

const desk = async (rooms) => {
  const cat = fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-'));
  const codes = ['HZ825', 'HZ822', 'HZ818'];
  fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify(Object.fromEntries(codes.map((c) => [c, { file: `${c}.jpg`, catalogue: 'T', look: c, name: `Film ${c}` }]))));
  for (const [i, c] of codes.entries()) fs.writeFileSync(path.join(cat, `${c}.jpg`), await sharp({ create: { width: 60, height: 60, channels: 3, background: { r: 30 + i * 90, g: 40 + i * 90, b: 50 + i * 80 } } }).jpeg().toBuffer());
  const asked = [];
  const d = new SocialDesk({ client: { hasFb: false, hasIg: false }, store: new SocialStore(''), catalogDir: cat, cfg: { designMode: 'gemini' }, imager: { enabled: false },
    write: async (r) => {
      if (r.kind !== 'design-plan') return '[]';
      asked.push(r.text);
      return JSON.stringify({ title_fa: 'طرح', room: rooms[Math.min(asked.length, rooms.length) - 1], scene: 'A room.', parts: codes.map((c, i) => ({ code: c, where: ['tall doors', 'wall panels', 'drawer fronts'][i] })) });
    } });
  d.ensureNames = async () => 0; d.researchTrends = async () => 0;
  return { d, asked };
};

test('«طرح»: the designer is told the room and the style, another room goes back to her, Gemini gets the style and he sees the turn', async () => {
  const { d, asked } = await desk(['Villa kitchen', 'Villa majlis with a long wall']);
  const r = await d.draftDesign({});
  assert.equal(asked.length, 2);
  assert.match(asked[0], /The room of this design is decided: Villa majlis\.[\s\S]*The style of this design is decided: Contemporary Arabic/);
  assert.match(asked[0], /THE VIDEO \(the owner, 12\/12[\s\S]*No brass, gold, beige/);
  assert.match(asked[1], /the room must be: Villa majlis \(now: Villa kitchen\)/);
  assert.match(r.prompt, /Style: Contemporary Arabic: slim arched openings/);
  assert.match(r.prompt, /15 seconds[\s\S]*calm British woman[\s\S]*"Ah-ree-ak\. Premium surface films\."/, 'the method stays');
  assert.match(r.text, /اتاق: مجلس \(1 از 22 در دور 1\)، سبک: عربی معاصر \(1 از 9\)/);
  assert.deepEqual(d.store.d.roomRound.used, ['majlis']);
});

test('«طرح» with three wrong rooms sends nothing and counts nothing', async () => {
  const { d, asked } = await desk(['Villa kitchen']);
  const r = await d.draftDesign({});
  assert.equal(asked.length, 3); assert.match(r.text, /طرح فرستاده نشد/);
  assert.deepEqual(d.store.d.roomRound.used, []); assert.deepEqual(d.store.d.designs || [], []);
});

test('a design from his photo: no room or style is told, its room counts', async () => {
  const { d, asked } = await desk(['Villa kitchen']);
  const r = await d.draftDesign({ inspiration: { image: Buffer.from('P'), mime: 'image/jpeg' } });
  assert.doesNotMatch(asked[0], /is decided|THE VIDEO/); assert.doesNotMatch(r.prompt, /Style:/);
  assert.match(r.text, /اتاق: آشپزخانه \(1 از 22 در دور 1\)/); assert.doesNotMatch(r.text, /سبک:/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { balanceLine, canBalance, filmClass, mendChoice, ruleFaults, sameName } from '../src/designrules.js';
import { SocialDesk, SocialStore } from '../src/social.js';

const sharp = (await import('sharp')).default;
const on = (code, where) => ({ code, where });
const good = [on('HZ804', 'floor-to-ceiling doors'), on('212', 'island sides'), on('HZ818', 'drawer fronts')]; // mid wood, dark solid, light solid

test('the locked rules (the owner, 02/12): one dark, one mid, one light; at most one wood or stone; vertical fronts only; each film its own surface', () => {
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(new URL('../src/filmclass.json', import.meta.url)))).length, 159);
  assert.deepEqual(filmClass('HZ804'), { value: 'mid', solid: false, kind: 'wood' });
  assert.deepEqual(ruleFaults({ films: good }), [], '«floor-to-ceiling» is not a floor');
  assert.match(ruleFaults({ films: [good[0], good[1], on('213', 'doors')] }).join(), /one film must be dark, one mid and one light/);
  assert.match(ruleFaults({ films: [good[0], good[1], on('HZ803', 'doors')] }).join(), /at most one wood or stone/);
  for (const w of ['the worktop', 'island top', 'stone flooring', 'the backsplash']) assert.match(ruleFaults({ films: [good[0], good[1], on('HZ818', w)] }).join(), /only on vertical fronts/, w);
  assert.match(ruleFaults({ films: [good[0], on('212', 'Doors'), on('HZ818', 'doors')] }).join(), /its own surface/);
  assert.match(ruleFaults({ films: good.slice(0, 2) }).join(), /exactly 3 films/);
  assert.deepEqual(ruleFaults({ films: good.slice(0, 2), want: 2 }), []);
  assert.match(ruleFaults({ films: good, fresh: ['216'] }).join(), /not been shown/);
  assert.deepEqual(ruleFaults({ films: [on('604', 'a'), on('215', 'b'), on('1803', 'c')], named: ['604', '215', '1803'] }), [], 'the films he names himself keep their balance');
  assert.deepEqual(ruleFaults({ films: [on('NEW1', 'a'), on('NEW2', 'b'), on('NEW3', 'c')] }), [], 'a code not classed yet is not refused');
});

test('the balance and the round: a wood never comes back before the round ends, the solids do, and the whole catalogue is shown', () => {
  const all = Object.keys(JSON.parse(fs.readFileSync(new URL('../src/filmclass.json', import.meta.url))));
  const woods = all.filter((k) => !filmClass(k).solid); const solids = all.filter((k) => filmClass(k).solid);
  assert.equal(canBalance(woods), false); assert.equal(canBalance(all), true);
  const used = new Set(); const grains = [];
  for (let n = 0; used.size < all.length; n++) {
    assert.ok(n < 200, 'the round ends');
    const fresh = all.filter((k) => !used.has(k));
    const pool = canBalance(fresh) ? fresh : [...new Set([...fresh, ...solids])];
    let pick = null;
    find: for (const a of fresh) for (const b of pool) for (const c of pool) if (a !== b && b !== c && a !== c && !ruleFaults({ films: [on(a, '1'), on(b, '2'), on(c, '3')], fresh }).length) { pick = [a, b, c]; break find; }
    assert.ok(pick, 'never stuck');
    for (const k of pick) { if (!filmClass(k).solid) grains.push(k); used.add(k); }
  }
  assert.equal(new Set(grains).size, grains.length);
});

async function desk(answers, extra = []) {
  const cat = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-'));
  const codes = ['HZ804', '212', 'HZ818', 'HZ803', '216', '205', ...extra];
  fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify(Object.fromEntries(codes.map((c) => [c, { file: `${c}.jpg`, catalogue: 'T', look: `look ${c}`, name: `Film ${c}` }]))));
  for (const [i, c] of codes.entries()) fs.writeFileSync(path.join(cat, `${c}.jpg`), await sharp({ create: { width: 60, height: 60, channels: 3, background: { r: 20 + i * 30, g: 20 + i * 30, b: 20 + i * 30 } } }).jpeg().toBuffer());
  const asks = [];
  const d = new SocialDesk({ client: { hasFb: false, hasIg: false }, store: new SocialStore(''), catalogDir: cat, cfg: { designMode: 'gemini' }, imager: { enabled: false },
    write: async (r) => { if (r.kind !== 'design-plan') return '[]'; asks.push(r); return JSON.stringify({ title_fa: 'طرح', room: 'Villa majlis', scene: 'A majlis.', parts: answers[Math.min(asks.length, answers.length) - 1] }); } });
  d.ensureNames = async () => 0; d.researchTrends = async () => 0;
  return { d, asks };
}

test('a plan that breaks a rule goes back with its fault; a good one is sent', async () => {
  const { d, asks } = await desk([[on('HZ804', 'doors'), on('HZ803', 'the worktop'), on('HZ818', 'fronts')], good]);
  const r = await d.geminiPackage({});
  assert.deepEqual(r.swatches.map((s) => s.code), ['HZ804', '212', 'HZ818']);
  assert.equal(asks.length, 2);
  assert.match(asks[1].text, /must be corrected: [\s\S]*at most one wood or stone[\s\S]*only on vertical fronts/);
  assert.match(asks[0].prefix, /HZ804: look HZ804 \[T\] \(mid, wood\), name «Film HZ804»/, 'the designer sees each film\'s light value and kind');
});

test('three broken plans: nothing is sent and no colour joins the round', async () => {
  const { d, asks } = await desk([[on('HZ804', 'doors'), on('HZ803', 'b'), on('HZ818', 'c')]]);
  const r = await d.geminiPackage({});
  assert.equal(asks.length, 3);
  assert.equal(r.prompt, undefined);
  assert.match(r.text, /^طرح فرستاده نشد/);
  assert.match(r.text, /دوباره بنویسید «آتوسا طرح»/, 'the words that work (her chat answers only to her name)');
  assert.equal(d.colourRound().shown, 0);
});

test('the balance is told before she chooses, and the list is in groups (03/12: she heard it only after a mistake)', async () => {
  const { d, asks } = await desk([good]);
  await d.geminiPackage({});
  assert.equal(asks.length, 1);
  assert.match(asks[0].text, /one marked dark, one marked mid and one marked light\. At most ONE of the three is wood or stone/);
  const value = (line) => ['dark', 'mid', 'light'].indexOf(/\((dark|mid|light), /.exec(line)?.[1]);
  const order = asks[0].prefix.split('\n').filter((x) => /\((dark|mid|light), /.test(x)).map(value);
  assert.deepEqual(order, [...order].sort(), 'dark first, then mid, then light');
  assert.match(balanceLine(2), /Exactly two films of different light value/);
});

test('a wrong choice is put right by code: what fits stays, the missing light value comes from the solids, the third time the films are fixed', async () => {
  const pool = ['HZ804', 'HZ803', 'HZ818', '212', '216', '205', '222'];
  const m = mendChoice({ codes: ['HZ804', 'HZ803', 'HZ818'], pool, fresh: pool });
  assert.deepEqual(m.keep, ['HZ804', 'HZ818'], 'the mid wood and the light solid stay, the second wood goes');
  assert.deepEqual(m.need.map((x) => x.value), ['dark']);
  assert.ok(m.need[0].codes.includes('212') && m.need[0].codes.every((k) => filmClass(k).solid && filmClass(k).value === 'dark'));
  assert.deepEqual(mendChoice({ codes: ['HZ804', 'HZ803'], pool, fresh: pool, named: ['HZ803'] }).keep[0], 'HZ803', 'the owner\'s own film is kept first');
  assert.equal(mendChoice({ codes: ['HZ804'], pool: ['HZ804', 'HZ803'], fresh: [] }), null, 'nothing fits: no list is forced');
  assert.deepEqual(mendChoice({ codes: ['HZ804', '212', 'HZ818'], pool, fresh: pool }).need, []);
  assert.deepEqual(mendChoice({ codes: ['216', 'HZ818'], pool, fresh: ['HZ803'] }).need, [{ value: 'dark', codes: ['HZ803'] }], 'an unseen wood comes before a solid already shown');
  // live: the same mistakes as 03/12 (two woods, then only two usable); the third answer is the fixed trio
  const { d, asks } = await desk([[on('HZ804', 'doors'), on('HZ803', 'b'), on('HZ818', 'c')], [on('HZ804', 'doors'), on('HZ803', 'b'), on('HZ818', 'c')], good], ['213']);
  const r = await d.geminiPackage({});
  assert.equal(asks.length, 3);
  assert.doesNotMatch(asks[1].prefix, /^HZ803:/m, 'the wrong wood is off the list');
  assert.match(asks[1].text, /Keep HZ804 and HZ818, and choose one of these dark films: /);
  assert.equal(asks[2].prefix.split('\n').length, 4, 'only the three films are left');
  const fixed = /Use exactly these films, each on its own surface: ([^.]+)\./.exec(asks[2].text)[1].split(', ');
  assert.deepEqual(ruleFaults({ films: fixed.map((c, i) => on(c, `s${i}`)) }), []);
  if (fixed.includes('212')) assert.deepEqual(r.swatches.map((x) => x.code), ['HZ804', '212', 'HZ818']);
});

test('a designer who always chooses badly still gives a right trio, at every point of the round', () => {
  const all = Object.keys(JSON.parse(fs.readFileSync(new URL('../src/filmclass.json', import.meta.url))));
  const woods = all.filter((k) => !filmClass(k).solid);
  for (let used = 0; used < all.length - 6; used += 7) {
    const fresh = all.filter((k, i) => (i * 37) % all.length >= used);
    const pool = all.filter((k) => fresh.includes(k) || filmClass(k).solid);
    for (let n = 0; n < 12; n++) {
      const codes = [0, 1, 2].map((j) => woods[(used * 5 + n * 11 + j * 17) % woods.length]);
      const m = mendChoice({ codes, pool, fresh });
      assert.ok(m, 'never stuck');
      const trio = [...m.keep, ...m.need.map((x) => x.codes[0])];
      assert.deepEqual(ruleFaults({ films: trio.map((c, i) => on(c, `s${i}`)) }), [], trio.join());
    }
  }
});

test("never two films of one name in a design (the owner, 07/12: «petrol blue» twice)", () => {
  assert.ok(sameName("Petrol blue solid", "Petrol blue"), "a finish word does not make a new name");
  assert.ok(sameName("Greige oak", "Whitewashed greige oak"), "the shorter name inside the longer one");
  assert.ok(sameName("Grey taupe", "Taupe grey"));
  assert.ok(!sameName("Light grey", "Dark grey"), "one shared word is not one name");
  assert.ok(!sameName("Greige", "Greige oak"), "a one-word name inside a longer one is not enough");
  assert.ok(!sameName("", "Greige oak"));
  assert.ok(!sameName("decorative film", "Decorative film"), "a film with no name yet is no twin");
  assert.ok(!sameName("Film HZ804", "Film HZ803"));
  const cls = { A: { value: "dark", solid: true }, B: { value: "mid", solid: true }, C: { value: "light", solid: true }, D: { value: "mid", solid: true } };
  const classOf = (k) => cls[k] || null;
  const names = { A: "Petrol blue", B: "Petrol blue solid", C: "Arctic white", D: "Stone grey" };
  const film = (code, where) => ({ code, where, name: names[code] });
  assert.match(ruleFaults({ films: [film("A", "a"), film("B", "b"), film("C", "c")], classOf }).join(), /have one name/);
  assert.deepEqual(ruleFaults({ films: [film("A", "a"), film("D", "b"), film("C", "c")], classOf }), []);
  assert.deepEqual(ruleFaults({ films: [film("A", "a"), film("B", "b"), film("C", "c")], named: ["A", "B"], classOf }), [], "the films he names himself are his");
  const m = mendChoice({ codes: ["A", "B", "C"], pool: ["A", "B", "C", "D"], classOf, nameOf: (k) => names[k] });
  assert.deepEqual(m.keep, ["A", "C"]);
  assert.deepEqual(m.need, [{ value: "mid", codes: ["D"] }], "the twin of a kept film is never offered");
});

test('a name shown in the round waits like a shown colour, until the films of new names cannot make a design (the owner, 07/12)', async () => {
  const cat = fs.mkdtempSync(path.join(os.tmpdir(), 'names-'));
  const names = { HZ804: 'Greige oak', 212: 'Espresso', HZ818: 'Ice white', HZ803: 'Whitewashed greige oak', 216: 'Sage green', 205: 'Graphite grey', 213: 'Petrol blue' };
  fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify(Object.fromEntries(Object.entries(names).map(([c, name]) => [c, { file: `${c}.jpg`, catalogue: 'T', look: `look ${c}`, name }]))));
  for (const c of Object.keys(names)) fs.writeFileSync(path.join(cat, `${c}.jpg`), await sharp({ create: { width: 60, height: 60, channels: 3, background: { r: 90, g: 90, b: 90 } } }).jpeg().toBuffer());
  const asks = [];
  const d = new SocialDesk({ client: { hasFb: false, hasIg: false }, store: new SocialStore(''), catalogDir: cat, cfg: { designMode: 'gemini' }, imager: { enabled: false },
    write: async (r) => { if (r.kind === 'design-plan') asks.push(r); return '[]'; } });
  d.ensureNames = async () => 0; d.researchTrends = async () => 0; d.challenge = async () => [];
  d.store.d.colourRound = { n: 1, used: ['HZ804'], at: 0 };
  assert.ok(d.colourRound().fresh.includes('HZ803'), 'it is still owed in the round');
  assert.ok(!d.unseenFilms().includes('HZ803'), '«Greige oak» was shown: «Whitewashed greige oak» waits');
  await d.designPlan({});
  assert.ok(!/^HZ803:/m.test(asks[0].prefix), 'not on the designer\'s list');
  assert.match(asks[0].text, /none whose name was already shown/);
  d.store.d.colourRound.used.push('212', '213'); // no dark film of a new name is left: it comes back, so the round can still end
  assert.ok(d.unseenFilms().includes('HZ803'));
  d.store.d.colourRound.used = ['216'];
  assert.deepEqual(d.unseenFilms(), d.colourRound().fresh, 'no name shown twice: the list is the round itself');
});

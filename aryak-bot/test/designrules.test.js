import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { canBalance, filmClass, ruleFaults } from '../src/designrules.js';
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

async function desk(answers) {
  const cat = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-'));
  const codes = ['HZ804', '212', 'HZ818', 'HZ803', '216', '205'];
  fs.writeFileSync(path.join(cat, 'catalog.json'), JSON.stringify(Object.fromEntries(codes.map((c) => [c, { file: `${c}.jpg`, catalogue: 'T', look: `look ${c}`, name: `Film ${c}` }]))));
  for (const [i, c] of codes.entries()) fs.writeFileSync(path.join(cat, `${c}.jpg`), await sharp({ create: { width: 60, height: 60, channels: 3, background: { r: 20 + i * 40, g: 20 + i * 40, b: 20 + i * 40 } } }).jpeg().toBuffer());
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
  assert.match(asks[0].prefix, /HZ804: look HZ804 \[T\] \(mid, wood\)/, 'the designer sees each film\'s light value and kind');
});

test('three broken plans: nothing is sent and no colour joins the round', async () => {
  const { d, asks } = await desk([[on('HZ804', 'doors'), on('HZ803', 'b'), on('HZ818', 'c')]]);
  const r = await d.geminiPackage({});
  assert.equal(asks.length, 3);
  assert.equal(r.prompt, undefined);
  assert.match(r.text, /^طرح فرستاده نشد/);
  assert.equal(d.colourRound().shown, 0);
});

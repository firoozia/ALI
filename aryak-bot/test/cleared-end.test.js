import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { clearedReply, readMoneyShape } from '../src/moneyshape.js';
import { eventsFromCaption } from '../src/captionevents.js';
import { deliver } from '../src/photoflow.js';
import { formatStaffStock } from '../src/stock-format.js';

// Made-up names and amounts.
test('«Cleared» at the end of a money post clears it and is no part of the name (the owner, 02/12)', () => {
  for (const t of ['Cash received from Zeta Work \n126 aed \nCleared', 'CASH RECEIVED FROM Zeta Work 126 AED CLEARED.', 'cash recived from Zeta Work 126 aed clear']) {
    const e = eventsFromCaption('payment', t).events[0];
    assert.deepEqual([e.kind, e.customer, e.amount, e.cleared], ['cash', 'Zeta Work', 126, true], t);
  }
  const star = eventsFromCaption('payment', 'CASH RECEIVED FROM Zeta Work 126 AED Cleared *').events[0];
  assert.deepEqual([star.customer, star.cleared, star.noInvoice], ['Zeta Work', true, true]);
  assert.equal(eventsFromCaption('payment', 'CASH RECEIVED FROM Zeta Work 126 AED').events[0].cleared, undefined);
  assert.equal(readMoneyShape('CHEQUE RECEIVED FROM CLEARVIEW DOORS 500 AED').name, 'CLEARVIEW DOORS', 'a name that begins with the word is kept');
  assert.deepEqual(eventsFromCaption('payment', 'CLEARED'), { cleared: true });
});

test('a reply that ends with «Cleared» gives the amount and the name of the payment it answers', () => {
  assert.deepEqual(clearedReply('Credited by cheque from zeta \n3409 aed\nCleared'), { amount: 3409, name: 'zeta' });
  assert.equal(clearedReply('Credited by cheque from zeta 3409 aed'), null, 'not cleared');
  assert.equal(clearedReply('Cleared'), null);
  assert.equal(clearedReply('from zeta 3409 Cleared'), null, 'no AED');
});

test('the questions in the group are real WhatsApp messages: { text } (25/11 to 30/11 every one failed as a bare string)', async () => {
  const index = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'index.js'), 'utf8');
  const calls = [...index.matchAll(/deliver\(\{[^\n]*?content: ([^\n]{0,24})/g)].map((m) => m[1]);
  assert.ok(calls.length >= 3, String(calls.length));
  for (const c of calls) assert.doesNotMatch(c, /^(?:`|'|"|whatForText)/, `a bare string is never sent: ${c}`);
  // a sender that behaves like the library: it looks inside the content, so a bare string throws
  const send = async (jid, content) => { if (!('text' in content)) throw new Error('no text'); return { key: { id: 'x' } }; };
  assert.equal((await deliver({ send, chatId: 'g', content: { text: 'What is this amount for?' }, quoted: {} })).ok, true);
  await assert.rejects(() => deliver({ send, chatId: 'g', content: 'What is this amount for?', quoted: {} }));
});

test('the open rolls of a stock answer are bold and joined by + (the owner, 02/12)', () => {
  const r = { found: true, code: '201', category: 'PVC film', unit: 'm', free: 63.3, reserved: 0, limit: 200, locations: ['Showroom: 7'],
    sizes: [{ size: '0.35*1400', free: 63.3, packages: 8, open: 8, limit: 200, packs: [{ qty: 120, count: 1 }], pieces: [7.1, 10.2, 6.1, 20, 5, 2.6, 4.8, 7.5], locations: ['Showroom'] }] };
  assert.match(formatStaffStock(r, '201', '', 'en'), /- Packages: 1 pack of 120 m \+ open: \*7\.1 m\* \+ \*10\.2 m\* \+ \*6\.1 m\* \+ \*20 m\* \+ \*5 m\* \+ \*2\.6 m\* \+ 2 more pieces \(total 63\.3 m\)/);
});

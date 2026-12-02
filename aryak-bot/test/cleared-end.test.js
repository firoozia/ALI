import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { clearedReply, readMoneyShape, rowOfCredit } from '../src/moneyshape.js';
import { eventsFromCaption } from '../src/captionevents.js';
import { deliver } from '../src/photoflow.js';
import { formatStaffStock } from '../src/stock-format.js';

// Made-up names and amounts.
import { cleanPaymentEvents } from '../src/payments.js';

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

test('«Credited by cheque / account» is a money shape (the owner, 02/12), with its slips, «oman» and «cleared»', () => {
  const ev = (t) => { const e = eventsFromCaption('payment', t).events[0]; return [e.kind, e.customer, e.amount, !!e.cleared, e.credited]; };
  assert.deepEqual(ev('Credited by cheque from zeta \n3409 aed\nCleared'), ['cheque', 'zeta', 3409, true, true]);
  assert.deepEqual(ev('Credited by cheque zeta work \n19575 aed'), ['cheque', 'zeta work', 19575, false, true]);
  assert.deepEqual(ev('Credit by cheque from al nova kitchen 3500 aed'), ['cheque', 'al nova kitchen', 3500, false, true]);
  assert.deepEqual(ev('Credited by account from zeta work 472.50 Aed Cleared'), ['transfer', 'zeta work', 472.5, true, true]);
  assert.deepEqual(ev('Credited by account oman from al nova \n9460 aed \nCleared'), ['transfer', 'al nova', 9460, true, true]);
  assert.equal(ev('Credited by account Omar Doors 500 aed')[1], 'Omar Doors', 'a name one letter from «oman» is kept');
  assert.ok(eventsFromCaption('payment', 'Credited by cheque from zeta 3409').askAed, 'AED is still asked');
  const sms = eventsFromCaption('payment', 'Your AC No: XXXXXXXX1234 is credited with AED 3409.00 for Outward Cheque Clearing. Login to Online Banking for details.').events[0];
  assert.deepEqual([sms.amount, sms.bankSms, sms.credited], [3409, true, undefined], 'the bank\'s own SMS is read as before');
});

test('a «credited by» post is never counted twice: it names the payment already recorded, and never takes another customer\'s', () => {
  const at = Date.parse('2026-12-01T08:00:00Z');
  const row = (ref, amount, customer = '', extra = {}) => ({ type: 'payment', kind: 'cash', ref, amount, customer, at, ...extra });
  const ev = (amount, customer, hours = 1) => ({ amount, customer, customerTyped: customer, at: at + hours * 3600000 });
  assert.equal(rowOfCredit([row('a', 3409)], ev(3409, 'zeta')).ref, 'a', 'the nameless bank row');
  assert.equal(rowOfCredit([row('a', 3409, 'zeta')], ev(3409, 'zeta')).ref, 'a', 'the same customer');
  assert.equal(rowOfCredit([row('a', 3409, 'nova')], ev(3409, 'zeta')), null, 'another customer is never taken');
  assert.equal(rowOfCredit([row('a', 3409, 'nova')], ev(3409, 'zeta'), { quotedRefs: new Set(['a']) }), null, 'not even when it is answered');
  assert.equal(rowOfCredit([row('a', 500), row('b', 500)], ev(500, 'zeta')), null, 'two nameless ones: no guess');
  assert.equal(rowOfCredit([row('a', 500), row('b', 500)], ev(500, 'zeta'), { quotedRefs: new Set(['b']) }).ref, 'b', 'the answered one');
  assert.equal(rowOfCredit([row('a', 3409)], ev(3409, 'zeta', 24 * 5)), null, 'five days later is another payment');
  assert.equal(rowOfCredit([row('a', 3409.5)], ev(3409, 'zeta')), null);
  assert.equal(rowOfCredit([row('a', 3409, '', { kind: 'cash_to_boss' })], ev(3409, 'zeta')), null, 'money out is never a customer\'s');
  // a cheque received four days before and credited now: the open cheque row, not the nameless bank message it is paired with
  const chq = row('c', 15817, 'zeta', { kind: 'cheque', at: at - 4 * 86400000 }); const sms = row('s', 15817);
  const credit = { ...ev(15817, 'zeta'), kind: 'cheque' };
  assert.equal(rowOfCredit([chq, sms], credit, { quotedRefs: new Set(['s']) }).ref, 'c');
  assert.equal(rowOfCredit([{ ...chq, cleared: true }, sms], credit, { quotedRefs: new Set(['s']) }).ref, 's', 'a cheque already cleared is another payment');
  assert.equal(rowOfCredit([{ ...chq, customer: 'nova' }, sms], credit, { quotedRefs: new Set(['s']) }).ref, 's', 'another customer\'s cheque is never taken');
  const index = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'index.js'), 'utf8');
  assert.ok(index.indexOf('rowOfCredit(tracker.events') < index.indexOf('await replyToPayment({ raw, groupId, content, quotedId, event })) continue;'), 'looked up before a reply can make a second row');
});

test('a cheque the owner marked cleared and the bank message about it are one payment', () => {
  const at = Date.parse('2026-12-01T08:00:00Z'); const DAY = 86400000;
  const sms = (extra = {}) => ({ type: 'payment', kind: 'cash', ref: 's', amount: 15817, customer: '', pendingName: true, at, text: 'Your AC No: XXXX1234 is credited with AED 15817.00 for Outward Cheque Clearing.', ...extra });
  const chq = (extra = {}) => ({ type: 'payment', kind: 'cheque', ref: 'c', amount: 15817, customer: 'zeta doors', at: at - 4 * DAY, text: 'cheque received from zeta doors 15817 aed', ...extra });
  const refs = (...events) => cleanPaymentEvents({ events }).map((e) => e.ref).sort().join(',');
  assert.equal(refs(chq(), sms()), 'c', 'open: as before');
  assert.equal(refs(chq({ cleared: true }), sms()), 'c', 'cleared by his word');
  assert.equal(refs(chq({ cleared: true }), sms({ customer: 'zeta doors', pendingName: false, cleared: true })), 'c', 'and the bank message named after it');
  assert.equal(refs(chq({ cleared: true }), sms({ customer: 'nova kitchen', pendingName: false })), 'c,s', 'the money of another customer is another payment');
  assert.equal(refs(chq({ cleared: true, clearedAt: at - 12 * DAY, at: at - 20 * DAY }), sms()), 'c,s', 'a cheque cleared long before is another payment');
  assert.equal(refs(chq({ cleared: true, at: at - 40 * DAY }), sms()), 'c,s', 'older than 30 days');
  assert.equal(refs(chq({ cleared: true }), sms(), sms({ ref: 's2', at: at + DAY })), 'c,s2', 'one cheque closes one bank message only');
  assert.equal(refs(chq({ cleared: true }), chq({ ref: 'd', customer: 'nova kitchen', cleared: true }), sms()), 'c,d,s', 'two that fit: no guess');
});

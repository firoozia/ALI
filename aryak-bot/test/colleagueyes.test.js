import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { colleagueYesNote } from '../src/colleagueyes.js';

test('a colleague\'s yes to his own invoice is answered once: only the owner approves (live 05/12)', () => {
  const told = new Set();
  assert.equal(colleagueYesNote('Yes', '*Invoice* #Q119 Customer: X', ['Q119'], told).id, 'Q119');
  assert.equal(colleagueYesNote('Yes', '*Invoice* #Q119', ['Q119'], told), null, 'said once');
  assert.equal(colleagueYesNote('ok', '', ['Q120'], new Set()).id, 'Q120', 'his only waiting one');
  assert.equal(colleagueYesNote('Yes', '', ['Q120', 'Q121'], new Set()), null, 'two waiting: no guess');
  assert.equal(colleagueYesNote('Yes', '*Invoice* #Q7', ['Q120'], new Set()), null, 'another person\'s invoice');
  assert.equal(colleagueYesNote('Yes', '', [], new Set()), null, 'nothing of his waits');
  assert.equal(colleagueYesNote('yes send it to the customer', '', ['Q120'], new Set()), null, 'more than a bare yes');
  const index = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'index.js'), 'utf8');
  assert.ok(index.indexOf('colleagueYesNote(text') < index.indexOf("if (!addressedIn(text, ctx, !test)) return false; // an internal group"), 'before a message without her name is dropped');
  assert.match(index, /p\.requester === asker\)/, 'only his own invoices');
});

test('the approve permission: a colleague decides only what he asked for, his number as the approver (the owner, 05/12)', () => {
  const index = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'index.js'), 'utf8');
  const fn = index.slice(index.indexOf('async function colleagueDecides'), index.indexOf('const toldYes'));
  assert.match(fn, /requester === person/);
  assert.match(fn, /if \(!mine\.includes\(id\)\) return false;/, 'another person\'s preview is never his');
  assert.match(fn, /approver: person \}\)/);
  assert.match(fn, /qboInvoices\.guard\(\)/, 'the kill switch and the caps stay');
  assert.ok(index.indexOf('await colleagueDecides({ text, quoted: quotedTextOf(ctx)') < index.indexOf('const mine = colleagueYesNote('), 'decided before the «only the owner» note');
  const q = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'qboinvoice.js'), 'utf8');
  assert.match(q, /if \(approver !== 'owner' && p\.requester !== approver\) return/);
});

test('in his own chat a bare «1» / «2» / «Yes» to a preview of hers that waits for him calls her (live 06/12: «1» to #S1 was dropped)', () => {
  const index = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'index.js'), 'utf8');
  assert.match(index, /!callsHer\(\{ text, names: config\.botNames, repliedToHer \}\) && !ownerAnswerWaits\(text\)\) \{\n    trace\(where, 'owner', 'own chat: the message does not call her/);
  const fn = index.slice(index.indexOf('function ownerAnswerWaits'), index.indexOf('async function handleStaffChat'));
  assert.match(fn, /statementPreviews\.openIds\('owner'\)\.length \|\| allPreviews\.openIds\(\)\.length/, 'a statement of his waits');
  assert.match(fn, /t\.length > 20\) return false/, 'only a short answer, never any message');
  assert.match(fn, /=== 'owner'/, 'only previews he asked for, never a colleague\'s');
});

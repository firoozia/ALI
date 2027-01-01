/**
 * Tests the sync of Code.gs inside the real Google Apps Script, on a COPY of the sheet only.
 *
 * 1. Make a copy of the sheet whose name contains TEST (File → Make a copy). Its own Apps Script comes with it.
 * 2. Put the new Code.gs in the copy and add this file to it.
 * 3. Project Settings → Script properties: ZINAX_SYNC_TEST_SHEET = the ID of the copy.
 * 4. Run testSync. The result is in the tab "Sync check" and in the log.
 *
 * It plays several phones by calling doPost directly, so it needs no deployment. It adds its own rolls
 * (ZTEST-…) and never changes another row. Delete the copy afterwards. Never add this file to the main sheet.
 */
function testSync() {
  const ss = SpreadsheetApp.getActive();
  const props = PropertiesService.getScriptProperties();
  if (!/TEST/i.test(ss.getName()) || props.getProperty('ZINAX_SYNC_TEST_SHEET') !== ss.getId()) {
    throw new Error('Only for a copy: its name must contain TEST and ZINAX_SYNC_TEST_SHEET must be its ID.');
  }
  // A copy has no properties of its own, so it gets a token only it knows.
  if (!props.getProperty('ZINAX_TOKEN')) props.setProperty('ZINAX_TOKEN', Utilities.getUuid());
  const token = props.getProperty('ZINAX_TOKEN');
  const run = 'ZTEST-' + Date.now().toString(36) + '-';
  const DAY = 24 * 3600 * 1000;
  const t0 = Date.now() - 20 * DAY;
  const col = function (name) { return SHEETS.Items.indexOf(name); };
  const results = [];
  let since = 0;

  function call(body) {
    body.token = token;
    return JSON.parse(doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
  }
  function phone(letter, x) {
    const body = { action: 'sync', since: since, device: run + letter, phone: run + 'phone' + letter, appVersion: '2.22.1', user: 'Test ' + letter };
    Object.keys(x).forEach(function (k) { body[k] = x[k]; });
    return call(body);
  }
  function item(no, x) {
    const i = { id: run + no, category: 'PVC', code: run + 'CODE', size: '0.30*1400', qty: 120, remaining: 120, unit: 'm', status: 'IN_STOCK',
      shipmentId: '', pallet: '', netKg: null, grossKg: null, receivedAt: t0, location: 'A', device: run + 'A', updatedAt: t0, reservedFor: '' };
    Object.keys(x || {}).forEach(function (k) { i[k] = x[k]; });
    return i;
  }
  function move(no, type, qty, at, x) {
    const m = { id: Utilities.getUuid(), itemId: run + no, type: type, qty: qty, at: at, device: run, unit: 'm', code: run + 'CODE', size: '0.30*1400' };
    Object.keys(x || {}).forEach(function (k) { m[k] = x[k]; });
    return m;
  }
  function cells() { SpreadsheetApp.flush(); return readAll_('Items'); }
  function check(name, got, expected) {
    const ok = JSON.stringify(got) === JSON.stringify(expected);
    results.push([ok ? 'OK' : 'WRONG', name, JSON.stringify(got), JSON.stringify(expected)]);
  }
  function others() {
    return JSON.stringify(cells().filter(function (r) { return String(r[0]).indexOf('ZTEST-') !== 0; }));
  }
  /** Sends [body] and stops the script after Items is written and before Movements is. */
  function stopped(letter, body) {
    const real = addMoves_;
    addMoves_ = function (moves) { if (moves.length) throw new Error('stopped by the test'); };
    try { return phone(letter, body); } finally { addMoves_ = real; }
  }

  // The first sync may add the new columns and take up hand edits made before; what the test must not touch is noted after it.
  const first = phone('A', {});
  if (!first.ok) throw new Error(first.error);
  since = first.now;
  const before = others();

  // ---- phone A receives the rolls ----
  const nos = ['two', 'stop', 'many', 'over', 'stale', 'cutundo', 'waste', 'whole', 'return', 'void', 'shipped', 'free', 'kept', 'old', 'typed', 'place'];
  phone('A', { items: nos.map(function (n) { return item(n); }), movements: nos.map(function (n) { return move(n, 'IN', 120, t0); }) });

  // ---- phone B works, and syncs ----
  const wasteOut = move('waste', 'WASTE', 20, t0 + DAY);
  const wholeOut = move('whole', 'OUT', 120, t0 + DAY, { customer: 'Bahar' });
  const cutOut = move('cutundo', 'CUT', 20, t0 + DAY, { customer: 'Bahar' });
  const oldOut = move('old', 'CUT', 20, t0 + DAY, { customer: 'Bahar' });
  const fromB = {
    items: [item('two', { remaining: 80, updatedAt: t0 + 5 * DAY }), item('stale', { remaining: 70, updatedAt: t0 + DAY }),
      item('over', { remaining: 20, updatedAt: t0 + DAY }), item('cutundo', { remaining: 100, updatedAt: t0 + DAY }),
      item('waste', { remaining: 100, updatedAt: t0 + DAY }), item('whole', { remaining: 0, status: 'SHIPPED', updatedAt: t0 + DAY }),
      item('return', { remaining: 0, status: 'SHIPPED', updatedAt: t0 + DAY }), item('void', { remaining: 0, status: 'VOID', updatedAt: t0 + DAY }),
      item('shipped', { remaining: 0, status: 'SHIPPED', updatedAt: t0 + DAY }), item('old', { remaining: 100, updatedAt: t0 + DAY }),
      item('free', { reservedFor: 'Bahar  Design', updatedAt: t0 + DAY }), item('kept', { reservedFor: 'Ali', updatedAt: t0 + DAY }),
      item('place', { location: 'New', updatedAt: t0 + 6 * DAY })],
    movements: [move('two', 'CUT', 40, t0 + 5 * DAY, { customer: 'Bahar' }), move('stale', 'CUT', 50, t0 + DAY, { customer: 'Bahar' }),
      move('over', 'CUT', 100, t0 + DAY, { customer: 'Bahar' }), cutOut, wasteOut, wholeOut,
      move('return', 'OUT', 120, t0 + DAY, { customer: 'Bahar' }), move('void', 'VOID', 120, t0 + DAY),
      move('shipped', 'OUT', 120, t0 + DAY, { customer: 'Bahar' }), oldOut,
      move('free', 'RESERVE', 120, t0 + DAY), move('kept', 'RESERVE', 120, t0 + DAY), move('place', 'MOVE', 120, t0 + 6 * DAY)],
  };
  phone('B', fromB);

  // ---- phone C was offline all week with its own old copies ----
  const fromC = {
    items: [item('two', { remaining: 90, updatedAt: t0 + 4 * DAY }), item('stale', { location: 'Shelf 9', updatedAt: t0 + 8 * DAY }),
      item('cutback', { remaining: 20, updatedAt: t0 + 2 * DAY }), item('waste', { updatedAt: t0 + 2 * DAY }), item('whole', { updatedAt: t0 + 2 * DAY }),
      item('return', { location: 'Returns', updatedAt: t0 + 2 * DAY }), item('void', { location: 'Z', updatedAt: t0 + 2 * DAY }),
      item('shipped', { remaining: 0, status: 'VOID', updatedAt: t0 + 2 * DAY }), item('free', { remaining: 110, updatedAt: t0 + 2 * DAY }),
      item('kept', { remaining: 110, updatedAt: t0 + 2 * DAY }), item('place', { location: 'Old', updatedAt: t0 + 2 * DAY })],
    movements: [move('two', 'CUT', 30, t0 + 4 * DAY, { customer: 'Ali' }), move('stale', 'MOVE', 120, t0 + 8 * DAY),
      move('cutundo', 'UNDO', 20, t0 + 2 * DAY, { reference: cutOut.id }), move('waste', 'UNDO', 20, t0 + 2 * DAY, { reference: wasteOut.id }),
      move('whole', 'UNDO', 120, t0 + 2 * DAY, { reference: wholeOut.id }), move('return', 'RETURN', 120, t0 + 2 * DAY, { customer: 'Bahar' }),
      move('void', 'IN', 120, t0 + 2 * DAY), move('shipped', 'VOID', 120, t0 + 2 * DAY),
      move('free', 'CUT', 10, t0 + 2 * DAY, { customer: 'bahar design' }), move('kept', 'CUT', 10, t0 + 2 * DAY, { customer: 'Sara' }),
      move('place', 'MOVE', 120, t0 + 2 * DAY)],
  };
  const answer = phone('C', fromC);

  // ---- the same things arrive again, and a second phone undoes the same waste ----
  phone('B', fromB);
  phone('C', fromC);
  phone('D', { items: [item('waste', { updatedAt: t0 + 3 * DAY })], movements: [move('waste', 'UNDO', 20, t0 + 3 * DAY, { reference: wasteOut.id })] });

  // ---- a phone with a version before 2.6.0 undoes a cut: the metres go back on the same roll ----
  phone('E', { phone: undefined, appVersion: undefined, items: [item('old', { updatedAt: t0 + 2 * DAY })],
    movements: [move('old', 'UNDO', 20, t0 + 2 * DAY, { reference: oldOut.id })] });

  // ---- the script stops halfway, another phone syncs in between, then the first one sends again ----
  const many = [];
  for (let k = 0; k < 30; k++) many.push(move('many', 'CUT', 1, t0 + DAY + k, { customer: 'Bahar' }));
  const half = {
    items: [item('stop', { remaining: 110, updatedAt: t0 + DAY }), item('stopnew', { remaining: 50, updatedAt: t0 + DAY }),
      item('many', { remaining: 90, updatedAt: t0 + DAY }), item('over', { remaining: 90, updatedAt: t0 + DAY })],
    movements: many.concat([move('stop', 'CUT', 10, t0 + DAY, { customer: 'Bahar' }), move('stopnew', 'IN', 120, t0 + DAY),
      move('stopnew', 'CUT', 70, t0 + DAY + 1, { customer: 'Bahar' }), move('over', 'CUT', 30, t0 + DAY, { customer: 'Ali' })]),
  };
  const logSize = readAll_('Movements').length;
  const halted = stopped('F', half);
  check('The script really stopped after Items and before Movements',
    [halted.ok, cells().some(function (r) { return String(r[0]) === run + 'stopnew'; }), readAll_('Movements').length - logSize], [false, true, 0]);
  phone('B', { items: [item('many', { remaining: 119, updatedAt: t0 + 2 * DAY })], movements: [move('many', 'CUT', 1, t0 + 2 * DAY, { customer: 'Bahar' })] });
  phone('F', half);

  // ---- Remaining typed by hand, then an older and a newer cut arrive ----
  const sheet = ss.getSheetByName('Items');
  const at = cells().map(function (r) { return String(r[0]); }).indexOf(run + 'typed') + 2;
  const cell = sheet.getRange(at, col('Remaining') + 1);
  cell.setValue(60);
  onEdit({ range: cell, value: '60', oldValue: '120' });
  phone('B', { items: [item('typed', { remaining: 105, updatedAt: Date.now() + 1000 })],
    movements: [move('typed', 'CUT', 10, t0 + DAY, { customer: 'Bahar' }), move('typed', 'CUT', 5, Date.now() + 1000, { customer: 'Bahar' })] });

  // ---- what the sheet says now ----
  const rows = {};
  cells().forEach(function (r) { rows[String(r[0])] = r; });
  const log = readAll_('Movements').filter(function (r) { return String(r[1]).indexOf(run) === 0; });
  const roll = function (no) { const r = rows[run + no]; return r ? [Number(r[col('Remaining')]), r[col('Status')]] : null; };
  const field = function (no, name) { return String(rows[run + no][col(name)]); };
  const tooMuch = log.filter(function (r) { return r[2] === 'ADJUST' && r[7] === MORE_TAKEN; });

  check('Two phones cut one roll (120 - 40 - 30)', roll('two'), [50, 'IN_STOCK']);
  check('The phone gets the amount of the sheet, not its own', answer.items.filter(function (i) { return i.id === run + 'two'; }).map(function (i) { return i.remaining; }), [50]);
  check('A phone with an old copy moves a roll: only the place changes', [roll('stale')[0], field('stale', 'Location')], [70, 'Shelf 9']);
  check('The later move wins, though its phone synced first', field('place', 'Location'), 'New');
  check('Undo of a cut: the old roll stays as it is', roll('cutundo'), [100, 'IN_STOCK']);
  check('Undo of a cut: the metres are on a new roll', roll('cutback'), [20, 'IN_STOCK']);
  check('Undo of a cut by an old app version: back on the same roll', roll('old'), [120, 'IN_STOCK']);
  check('Undo of waste by two phones counts once', roll('waste'), [120, 'IN_STOCK']);
  check('Undo of a whole roll shipped out', roll('whole'), [120, 'IN_STOCK']);
  check('Whole roll returned by the customer, to another place', [roll('return')[0], field('return', 'Location')], [120, 'Returns']);
  check('A deleted label received again', [roll('void'), field('void', 'Location')], [[120, 'IN_STOCK'], 'Z']);
  check('A shipped roll cannot be deleted by an old copy', roll('shipped'), [0, 'SHIPPED']);
  check('A cut for the customer it is reserved for ends the reservation', [roll('free')[0], field('free', 'ReservedFor')], [110, '']);
  check('A cut for someone else leaves the reservation', [roll('kept')[0], field('kept', 'ReservedFor')], [110, 'Ali']);
  check('Stopped halfway and sent again: counted once', [roll('stop')[0], roll('stopnew')[0]], [110, 50]);
  check('30 cuts of one roll, stopped halfway and sent again: counted once', roll('many'), [89, 'IN_STOCK']);
  check('More taken than was left: 0, and one line in the log', [roll('over'), tooMuch.map(function (r) { return [String(r[1]).slice(run.length), Number(r[3])]; })], [[0, 'SHIPPED'], [['over', 10]]]);
  check('An amount typed by hand stands over an older cut, a newer cut comes off it', roll('typed'), [55, 'IN_STOCK']);
  const ids = log.map(function (r) { return String(r[0]); });
  check('No movement is in the log twice', ids.length - Object.keys(ids.reduce(function (o, id) { o[id] = true; return o; }, {})).length, 0);

  // ---- two admins, one request ----
  const request = { id: run + 'request', kind: 'UNDO', target: 'x', summary: 'Test', requestedBy: 'Test', device: run + 'A', requestedAt: t0, status: 'PENDING', updatedAt: t0 };
  phone('A', { requests: [request] });
  const claim = function (p, release) { return call({ action: 'claim', id: request.id, phone: run + p, release: release }); };
  check('One admin phone at a time gets a request', [claim('1').granted, claim('2').granted, claim('1').granted], [true, false, true]);
  claim('2', true);
  check('Only the phone that has it can give it back', claim('2').granted, false);
  claim('1', true);
  check('Given back: another admin can answer', claim('2').granted, true);
  request.status = 'APPROVED'; request.decidedBy = 'Ali'; request.decidedAt = t0 + 1; request.updatedAt = t0 + 1;
  phone('A', { requests: [request] });
  check('An answered request cannot be answered again', [claim('2').granted, claim('2').decidedBy], [false, 'Ali']);

  // ---- one letter on two phones ----
  const sharedNow = function (p) {
    return phone('L', { phone: run + p }).devices.filter(function (d) { return d.device === run + 'L'; })[0].shared;
  };
  check('A letter used by two phones in turn is reported', [sharedNow('p1'), sharedNow('p2'), sharedNow('p1')], [false, false, true]);

  // ---- with Names.gs in the same project ----
  if (typeof nameKey_ === 'function') {
    check('Names.gs still tells two codes of a group apart', nameKey_('PVC', '101', '0.30*1400') === nameKey_('PVC', '102', '0.30*1400'), false);
  }
  check('Every other row of Items is exactly as before', others() === before, true);

  const wrong = results.filter(function (r) { return r[0] !== 'OK'; }).length;
  const out = ss.getSheetByName('Sync check') || ss.insertSheet('Sync check');
  out.clearContents();
  const table = [['Result', 'What was tested', 'Got', 'Expected']].concat(results);
  out.getRange(1, 1, table.length, 4).setValues(table);
  Logger.log('Sync check: ' + (results.length - wrong) + ' of ' + results.length + ' OK' + (wrong ? ', ' + wrong + ' WRONG' : ''));
  return wrong;
}

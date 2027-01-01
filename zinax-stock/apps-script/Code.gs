/**
 * Zinax Stock: Google Sheets backend.
 *
 * Install (once):
 * 1. Create a Google Sheet named "Zinax Stock Data".
 * 2. Extensions > Apps Script, paste this file, save.
 * 3. Run `setup` and allow access. The log prints the token and the admin code for the app.
 *    (Run it again any time to see them; it changes nothing else.)
 * 4. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *    Copy the URL ending in /exec into the app's Settings with the token.
 *
 * `setup` also installs the nightly backup (see BACKUP_* below). Run `backupNow` to make one at once.
 */

// Every night at BACKUP_HOUR a copy of the whole sheet goes to BACKUP_FOLDER in Google Drive.
// All copies of the last BACKUP_DAYS days are kept, then the first copy of each month for BACKUP_MONTHS months.
const BACKUP_HOUR = 2;
const BACKUP_DAYS = 30;
const BACKUP_MONTHS = 12;
const BACKUP_FOLDER = 'Zinax Stock Backups';

// AI assistant: default BotLimit per product group (group ID -> amount in the group's unit), used when neither the
// Products tab nor the Groups tab has one. Below or at this the assistant stays silent and tells the sales manager.
const BOT_LIMIT_DEFAULTS = { PVC: 200 };

// Stock and By location tabs: all sizes of a code are added up on one line, except in the groups whose StockBySize
// column (in the Groups tab, right after BotLimit, typed in the sheet only) is TRUE: there each size is a line of
// its own, for groups whose code is general and whose size is the model (saw blades, router bits, slides).
// FALSE adds the sizes up again. An empty cell means TRUE for the groups listed here and FALSE for the others.
const STOCK_BY_SIZE_DEFAULTS = ['G_TOOLS', 'G_SLIDE_DRAWER'];

// Column order of each sheet. The first column is the row ID; ServerAt is set by this script.
const SHEETS = {
  Items: ['ID', 'Category', 'Code', 'Size', 'Qty', 'Remaining', 'Unit', 'Status', 'Shipment', 'Pallet', 'NetKg', 'GrossKg',
          'ReceivedAt', 'Location', 'Device', 'UpdatedAt', 'ServerAt', 'ShipmentId', 'ReservedFor', 'Check',
          // Applied: Movements counted in Remaining by the last sync (see applyItems_). Filled by this script.
          'Applied'],
  Movements: ['ID', 'ItemID', 'Type', 'Qty', 'Unit', 'Code', 'Size', 'Reference', 'At', 'Device', 'ServerAt', 'User',
              'Customer', 'Invoice'],
  Shipments: ['ID', 'Name', 'Source', 'CreatedAt', 'UpdatedAt', 'ServerAt'],
  Expected: ['ID', 'ShipmentID', 'Pallet', 'Line', 'Category', 'Code', 'Size', 'Qty', 'Unit', 'NetKg', 'GrossKg', 'ItemID',
             'UpdatedAt', 'ServerAt', 'LabelID'],
  // Customer library shared by the phones. Add a name on a new row, fix a name, or put TRUE in Hidden to stop suggesting it.
  Customers: ['ID', 'Name', 'CreatedAt', 'By', 'Hidden', 'UpdatedAt', 'ServerAt'],
  // People who sign in to the app. Role ADMIN or USER; Active FALSE stops someone signing in. PINs are stored hashed.
  Users: ['ID', 'Name', 'Role', 'CanReceive', 'Active', 'PinHash', 'Salt', 'UpdatedAt', 'ServerAt'],
  // Product groups. ID is stored on labels; Name, Unit and Pack can be changed here. Add a group by typing a Name on a new row.
  // BotLimit: default for the AI assistant of products in this group with no BotLimit of their own (see botStock_).
  // The next column, StockBySize, is kept outside this list so phones never write it (see stockBySize_).
  Groups: ['ID', 'Name', 'Unit', 'Pack', 'Order', 'Hidden', 'UpdatedAt', 'ServerAt', 'BotLimit'],
  // Product catalog. Group is a group ID from the Groups tab. Add a product by typing a Group and Code on a new row.
  // MinQty: minimum stock in Unit; at or under it the product is listed in the Low stock tab and warned about in the app.
  // BotLimit: the AI assistant tells a customer "available" only when free stock is above what they ask for plus this.
  Products: ['ID', 'Group', 'Code', 'Size', 'Unit', 'PackQty', 'Note', 'Hidden', 'UpdatedAt', 'ServerAt', 'MinQty', 'BotLimit'],
  // Undo and delete asked by users, and the admin's answer.
  Requests: ['ID', 'Kind', 'Target', 'Summary', 'Reason', 'RequestedBy', 'Device', 'RequestedAt', 'Status', 'DecidedBy',
             'DecidedAt', 'Note', 'UpdatedAt', 'ServerAt', 'Payload'],
  // One row per phone: who used it and when it last synced, so a phone that stopped syncing is noticed.
  // Phones: the phones seen with this letter, latest first. SharedAt: when two of them were last seen using it in turn.
  Devices: ['Device', 'User', 'AppVersion', 'LastSync', 'LastSyncAt', 'Phones', 'SharedAt'],
  // Stock counts finished in the app: what was expected in a place, what was found, missing and extra.
  Counts: ['ID', 'Place', 'At', 'By', 'Device', 'Expected', 'Found', 'Missing', 'Extra', 'MissingIDs', 'ExtraIDs'],
};

// Columns kept as plain text so codes like "0101" or sizes like "0.30*1400" are not turned into numbers.
const TEXT_COLUMNS = {
  Items: ['Code', 'Size', 'Pallet'],
  Movements: ['Code', 'Size', 'Invoice'],
  Expected: ['Pallet', 'Code', 'Size'],
  Shipments: [],
  Customers: ['Name'],
  Users: ['Name', 'PinHash', 'Salt'],
  Requests: ['Target'],
  Groups: ['Name'],
  Products: ['Code', 'Size', 'Note'],
  Devices: ['Device', 'User', 'AppVersion'],
  Counts: ['Place', 'MissingIDs', 'ExtraIDs'],
};

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(function (name) { sheet_(name); });
  stockSheet_();
  outSheet_();
  cutsSheet_();
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('ZINAX_TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    props.setProperty('ZINAX_TOKEN', token);
  }
  const adminCode = adminCode_();
  let botToken = props.getProperty('ZINAX_BOT_TOKEN');
  if (!botToken) {
    botToken = 'bot' + Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty('ZINAX_BOT_TOKEN', botToken);
  }
  ScriptApp.getProjectTriggers()
    .filter(function (t) { return ['weeklyBackup', 'nightlyBackup'].indexOf(t.getHandlerFunction()) >= 0; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('nightlyBackup').timeBased().everyDays(1).atHour(BACKUP_HOUR).create();
  Logger.log('Token for the app: ' + token);
  Logger.log('Admin code (to create the first admin or reset a PIN): ' + adminCode);
  Logger.log('Token for the AI assistant (read-only stock): ' + botToken);
  Logger.log('Sheet: ' + ss.getUrl());
}

function doGet() {
  return json_({ ok: true, app: 'Zinax Stock', hint: 'POST from the app to sync.' });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Bad request' });
  }
  const props = PropertiesService.getScriptProperties();
  // The AI assistant has its own token and can only read: stock and the report of goods sent out.
  if (req.action === 'botStock' || req.action === 'botReport' || req.action === 'botNames') {
    const botToken = props.getProperty('ZINAX_BOT_TOKEN');
    if (!botToken || req.token !== botToken) return json_({ ok: false, error: 'Wrong bot token' });
    if (req.action === 'botNames') return json_(botNames_(req));
    return json_(req.action === 'botReport' ? botReport_(req) : botStock_(req));
  }
  const token = props.getProperty('ZINAX_TOKEN');
  if (!token || req.token !== token) return json_({ ok: false, error: 'Wrong token. Copy it again from the Apps Script log.' });
  // Asked every few seconds by open apps: answers without touching the sheet.
  if (req.action === 'poll') return json_({ ok: true, rev: props.getProperty('ZINAX_REV') || '0' });
  if (req.action === 'verifyAdmin') {
    const code = props.getProperty('ZINAX_ADMIN_CODE');
    if (!code) return json_({ ok: false, error: 'No admin code yet. In Apps Script run setup once, then read the code in the log.' });
    return json_(String(req.code || '').trim().toUpperCase() === code ? { ok: true } : { ok: false, error: 'Wrong admin code' });
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    if (req.action === 'ping') return json_({ ok: true, now: Date.now() });
    if (req.action === 'sync') return json_(sync_(req));
    if (req.action === 'claim') return json_(claim_(req));
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

function sync_(req) {
  // Hand edits in the Items tab that onEdit missed are sent to the phones from here.
  const handEdited = itemsEdited_();
  const now = Date.now();
  const since = Number(req.since) || 0;
  const shipmentNames = {};

  upsert_('Shipments', req.shipments || [], function (s) {
    return [s.id, s.name, s.source, date_(s.createdAt), s.updatedAt, now];
  }, 4);
  readAll_('Shipments').forEach(function (r) { shipmentNames[r[0]] = r[1]; });

  upsert_('Expected', req.expected || [], function (u) {
    return [u.id, u.shipmentId, u.pallet, u.lineNo, u.category, u.code, u.size, u.qty, u.unit,
            blank_(u.netKg), blank_(u.grossKg), u.itemId || '', u.updatedAt, now, u.labelId || ''];
  }, 12);

  applyItems_(req, now, shipmentNames);

  upsert_('Customers', req.customers || [], function (c) {
    return [c.id, c.name, date_(c.createdAt), c.createdBy || '', c.hidden ? true : false, c.updatedAt, now];
  }, 5);

  upsert_('Users', req.users || [], function (u) {
    return [u.id, u.name, u.role === 'ADMIN' ? 'ADMIN' : 'USER', u.canReceive ? true : false, u.active === false ? false : true,
            u.pinHash || '', u.salt || '', u.updatedAt, now];
  }, 7);

  // A decision is final: once approved or rejected, a later write from another phone does not change it.
  upsert_('Requests', req.requests || [], function (r) {
    return [r.id, r.kind, r.target, r.summary || '', r.reason || '', r.requestedBy || '', r.device || '', date_(r.requestedAt),
            r.status || 'PENDING', r.decidedBy || '', date_(r.decidedAt), r.note || '', r.updatedAt, now, r.payload || ''];
  }, 12, function (old) { return old[8] && old[8] !== 'PENDING'; });

  upsert_('Groups', req.groups || [], function (g) {
    return [g.id, g.name, g.unit, g.pack, Number(g.order) || 0, g.hidden ? true : false, g.updatedAt, now, ''];
  }, 6, null, [8]);
  upsert_('Products', req.products || [], function (p) {
    return [p.id, p.groupId, p.code, p.size || '', p.unit, Number(p.packQty) || '', p.note || '', p.hidden ? true : false, p.updatedAt, now,
            Number(p.minQty) || '', ''];
  }, 8, null, [11]);

  appendNew_('Counts', req.counts || [], function (c) {
    return [c.id, c.place || '', date_(c.at), c.user || '', c.device || '', Number(c.expected) || 0, Number(c.found) || 0,
            Number(c.missing) || 0, Number(c.extra) || 0, (c.missingIds || []).join(', '), (c.extraIds || []).join(', ')];
  });
  if (req.device) deviceSeen_(req, now);

  const pushed = ['shipments', 'expected', 'items', 'movements', 'customers', 'users', 'requests', 'groups', 'products']
    .some(function (k) { return (req[k] || []).length; });
  if (pushed) bump_();

  if (handEdited || (req.items || []).length || (req.movements || []).length || (req.products || []).length || (req.groups || []).length) stockSheet_();
  if ((req.movements || []).length) { outSheet_(); cutsSheet_(); }
  const movementsSince = req.movementsSince === undefined ? since : Number(req.movementsSince) || 0;

  return {
    ok: true,
    now: now,
    sheetUrl: SpreadsheetApp.getActive().getUrl(),
    devices: readAll_('Devices').filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
      return { device: String(r[0]), user: String(r[1] || ''), appVersion: String(r[2] || ''), at: Number(r[4]) || 0,
               shared: now - (Number(r[6]) || 0) < SHARED_LETTER_MS };
    }),
    lastBackup: Number(PropertiesService.getScriptProperties().getProperty('ZINAX_LAST_BACKUP') || 0),
    shipments: changed_('Shipments', since).map(function (r) {
      return { id: r[0], name: r[1], source: r[2], createdAt: ms_(r[3]), updatedAt: Number(r[4]) };
    }),
    expected: changed_('Expected', since).map(function (r) {
      return { id: r[0], shipmentId: r[1], pallet: String(r[2]), lineNo: Number(r[3]), category: r[4], code: String(r[5]),
               size: String(r[6]), qty: Number(r[7]), unit: r[8], netKg: num_(r[9]), grossKg: num_(r[10]),
               itemId: r[11], updatedAt: Number(r[12]), labelId: String(r[14] || '') };
    }),
    items: changed_('Items', since).map(function (r) {
      return { id: r[0], category: r[1], code: String(r[2]), size: String(r[3]), qty: Number(r[4]), remaining: Number(r[5]),
               unit: r[6], status: r[7], pallet: String(r[9]), netKg: num_(r[10]), grossKg: num_(r[11]),
               receivedAt: ms_(r[12]), location: String(r[13]), device: r[14], updatedAt: Number(r[15]), shipmentId: r[17],
               reservedFor: String(r[18] || '') };
    }),
    movements: changed_('Movements', movementsSince).map(function (r) {
      return { id: r[0], itemId: r[1], type: r[2], qty: Number(r[3]), unit: r[4], code: String(r[5]), size: String(r[6]),
               reference: String(r[7]), at: ms_(r[8]), device: String(r[9]), user: String(r[11] || ''),
               customer: String(r[12] || ''), invoice: String(r[13] || '') };
    }),
    rev: PropertiesService.getScriptProperties().getProperty('ZINAX_REV') || '0',
    groups: changed_('Groups', since).filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
      return { id: String(r[0]), name: String(r[1]), unit: String(r[2]), pack: String(r[3]), order: Number(r[4]) || 0,
               hidden: yes_(r[5]), updatedAt: Number(r[6]) || 0 };
    }),
    products: changed_('Products', since).filter(function (r) { return String(r[0]).trim() && String(r[2]).trim(); }).map(function (r) {
      return { id: String(r[0]), groupId: String(r[1]), code: String(r[2]), size: String(r[3]), unit: String(r[4]),
               packQty: Number(r[5]) || 0, note: String(r[6] || ''), hidden: yes_(r[7]), updatedAt: Number(r[8]) || 0,
               minQty: Number(r[10]) || 0 };
    }),
    users: changed_('Users', since).filter(function (r) { return String(r[1]).trim(); }).map(function (r) {
      return { id: String(r[0]), name: String(r[1]).trim(), role: String(r[2]).trim().toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER',
               canReceive: yes_(r[3]), active: r[4] === '' ? true : yes_(r[4]), pinHash: String(r[5] || ''),
               salt: String(r[6] || ''), updatedAt: Number(r[7]) || 0 };
    }),
    requests: changed_('Requests', since).map(function (r) {
      return { id: String(r[0]), kind: String(r[1]), target: String(r[2]), summary: String(r[3]), reason: String(r[4]),
               requestedBy: String(r[5]), device: String(r[6]), requestedAt: ms_(r[7]), status: String(r[8] || 'PENDING'),
               decidedBy: String(r[9] || ''), decidedAt: ms_(r[10]), note: String(r[11] || ''), updatedAt: Number(r[12]) || 0,
               payload: String(r[14] || '') };
    }),
    customers: changed_('Customers', since).filter(function (r) { return String(r[1]).trim(); }).map(function (r) {
      return { id: String(r[0]), name: String(r[1]).trim(), createdAt: ms_(r[2]), createdBy: String(r[3] || ''),
               hidden: yes_(r[4]), updatedAt: Number(r[5]) || 0 };
    }),
  };
}

// ---------- amounts from the log ----------

const TAKES = ['OUT', 'CUT', 'WASTE', 'DAMAGE', 'SPLIT'];
const HAND_EDIT = 'Edited in sheet';
const MORE_TAKEN = 'More was taken than was left';

/**
 * Takes the packages and movements a phone sends. What is left on a package already in the sheet comes only from
 * the log: each new movement is added to or taken off the sheet's own amount, once. The amount the phone holds is
 * never copied, because a phone that was offline does not know what the others took meanwhile. Its place, its
 * reservation and its code follow the latest move, reservation or correction in the log. A package the sheet does
 * not have yet is taken as the phone sends it.
 *
 * Items is written before Movements, and Applied names the movements counted in it. If the script stops between
 * the two, the phone sends the same movements again and they are logged without being counted twice.
 * Names here must not repeat one in Names.gs: both files share one project.
 */
function applyItems_(req, now, shipmentNames) {
  const sent = req.items || [];
  const allMoves = req.movements || [];
  if (!sent.length && !allMoves.length) return;
  const C = function (name) { return SHEETS.Items.indexOf(name); };
  const LEFT = C('Remaining'), STATUS = C('Status'), APPLIED = C('Applied');
  const log = readAll_('Movements');
  const logged = {};
  log.forEach(function (r) { logged[String(r[0])] = true; });
  const taken = {};
  const moves = allMoves.filter(function (m) {
    const id = String(m.id);
    if (logged[id] || taken[id]) return false;
    return taken[id] = true;
  }).sort(function (a, b) { return (Number(a.at) || 0) - (Number(b.at) || 0); });
  const movesOf = {};
  moves.forEach(function (m) { (movesOf[String(m.itemId)] = movesOf[String(m.itemId)] || []).push(m); });
  const sentOf = {};
  sent.forEach(function (i) { sentOf[String(i.id)] = i; });
  const touched = Object.keys(sentOf).concat(Object.keys(movesOf).filter(function (id) { return !sentOf[id]; }));

  const data = readAll_('Items');
  const index = {};
  data.forEach(function (r, n) { index[String(r[0])] = n; });
  const known = historyOf_(log, touched, moves);
  // Undoing a cut makes a new roll, sent along with no movement saying where it came from. App versions before
  // 2.6.0 put the metres back on the roll itself and send no new one. (Versions before 2.15.0 do not say which they are.)
  const backOnRoll = !req.appVersion && !sent.some(function (i) {
    return index[String(i.id)] === undefined && !(movesOf[String(i.id)] || []).some(function (m) { return ['IN', 'SPLIT_IN', 'RETURN'].indexOf(m.type) >= 0; });
  });
  const corrections = [];
  const changed = [];

  touched.forEach(function (id) {
    const i = sentOf[id];
    const mine = movesOf[id] || [];
    const n = index[id];
    const again = n !== undefined && data[n][STATUS] === 'VOID' && i && mine.some(function (m) { return m.type === 'IN'; });
    if (n === undefined || again) {
      // New to the sheet, or a deleted carton received again: the phone that labelled it knows it best.
      if (!i) return;
      const row = [i.id, i.category, i.code, i.size, i.qty, i.remaining, i.unit, i.status, shipmentNames[i.shipmentId] || '',
        i.pallet || '', blank_(i.netKg), blank_(i.grossKg), date_(i.receivedAt), i.location || '', i.device,
        again ? Math.max(Number(i.updatedAt) || 0, (Number(data[n][C('UpdatedAt')]) || 0) + 1) : i.updatedAt,
        now, i.shipmentId || '', i.reservedFor || '', '', applied_('', mine, logged)];
      if (again) data[n] = withCheck_(row);
      else { index[id] = data.length; data.push(withCheck_(row)); }
      changed.push(index[id]);
      return;
    }
    const r = data[n];
    const past = known[id];
    const counted = String(r[APPLIED] || '').split(' ');
    const fresh = mine.filter(function (m) { return counted.indexOf(String(m.id)) < 0; });
    const qty = Number(r[C('Qty')]) || 0;
    let left = Number(r[LEFT]) || 0;
    let over = 0;
    let amount = false;
    fresh.forEach(function (m) {
      const at = Number(m.at) || 0;
      // Deleted and received again before the phone synced.
      if (r[STATUS] === 'VOID' && m.type === 'IN' && i) { r[STATUS] = 'IN_STOCK'; r[C('Location')] = i.location || ''; left = Number(m.qty) || 0; amount = true; }
      if (r[STATUS] === 'VOID') return;
      // Someone typed the amount in the sheet after this happened: what they saw on the roll stands.
      if (at < past.typedAt) return;
      if (m.type === 'VOID') {
        // Not when another phone has shipped it meanwhile: it was a real package.
        if (left > 0) { r[STATUS] = 'VOID'; left = 0; amount = true; }
        return;
      }
      const change = change_(m, qty, known, backOnRoll && i && (Number(i.updatedAt) || 0) >= at);
      if (!change) return;
      amount = true;
      left += change;
      if (left > qty && change > 0) left = qty;
      if (left < 1e-6) { if (left < -1e-6) over -= left; left = 0; }
      if (m.type !== 'OUT' && m.type !== 'CUT') return;
      if (customerNameKey_(r[C('ReservedFor')]) === customerNameKey_(m.customer)) r[C('ReservedFor')] = '';
    });
    if (amount) {
      r[LEFT] = Math.round(left * 1e6) / 1e6;
      if (r[STATUS] !== 'VOID') r[STATUS] = r[LEFT] > 0 ? 'IN_STOCK' : 'SHIPPED';
    }
    if (i) {
      const latest = function (kind, before) { return fresh.some(function (m) { return kind(m) && (Number(m.at) || 0) >= before; }); };
      if (latest(movesPlace_, past.placeAt)) r[C('Location')] = i.location || '';
      if (latest(function (m) { return m.type === 'RESERVE'; }, past.reserveAt)) r[C('ReservedFor')] = i.reservedFor || '';
      if (latest(function (m) { return m.type === 'EDIT'; }, past.editAt)) {
        ['Category', 'Code', 'Size', 'Unit'].forEach(function (f) { r[C(f)] = i[f.toLowerCase()]; });
      }
    }
    if (r[STATUS] !== 'IN_STOCK') r[C('ReservedFor')] = '';
    r[APPLIED] = applied_(r[APPLIED], fresh, logged);
    // Two phones took more than there was: the difference goes in the log, so it can be seen in the label's history.
    // Applied keeps it too ("over-<movement>=20"), so it is still logged when the script stops before the log is written.
    if (over > 1e-6) r[APPLIED] += ' over-' + fresh[fresh.length - 1].id + '=' + Math.round(over * 1e6) / 1e6;
    r[APPLIED].split(' ').forEach(function (a) {
      if (a.indexOf('over-') !== 0) return;
      const row = sheetMove_(r, 'ADJUST', Number(a.split('=')[1]), MORE_TAKEN, now);
      row[0] = a.split('=')[0];
      corrections.push(row);
    });
    // Never older than any phone's copy, so every phone takes the corrected row.
    r[C('UpdatedAt')] = Math.max((Number(r[C('UpdatedAt')]) || 0) + (i ? 0 : 1), i ? Number(i.updatedAt) || 0 : 0);
    r[C('ServerAt')] = now;
    withCheck_(r);
    changed.push(n);
  });
  writeRows_(sheet_('Items'), data, changed, SHEETS.Items.length);
  SpreadsheetApp.flush();
  addMoves_(moves.map(function (m) {
    return [m.id, m.itemId, m.type, m.qty, m.unit, m.code, m.size, m.reference || '', date_(m.at), m.device, now, m.user || '',
            m.customer || '', m.invoice || ''];
  }).concat(corrections));
}

/**
 * How much movement [m] adds to (or takes off) the package it names, which holds [qty] when full. [backOnRoll]:
 * undoing a cut put the metres back on the roll itself (an old app version).
 */
function change_(m, qty, known, backOnRoll) {
  const q = Number(m.qty) || 0;
  if (TAKES.indexOf(m.type) >= 0) return -q;
  // On a package the sheet already has, a return is always the whole package coming back on its own label.
  if (m.type === 'RETURN') return q;
  if (m.type !== 'UNDO') return 0;
  const was = known.undone[String(m.reference)];
  if (!was || was.by !== String(m.id)) return 0;
  if (backOnRoll) return q;
  // A cut, or part of a roll shipped out, came back as a new roll with its own label.
  return was.type === 'CUT' || (was.type === 'OUT' && was.qty < qty - 1e-6) ? 0 : q;
}

/** What the log says about packages [ids], and, for each movement undone by [moves], what it was and which UNDO came first. */
function historyOf_(log, ids, moves) {
  const known = { undone: {} };
  ids.forEach(function (id) { known[id] = { typedAt: 0, placeAt: 0, reserveAt: 0, editAt: 0 }; });
  const wanted = {};
  moves.forEach(function (m) { if (m.type === 'UNDO') wanted[String(m.reference)] = {}; });
  const first = function (ref, id) { if (wanted[ref] && !wanted[ref].by) wanted[ref].by = id; };
  const is = function (id, type, qty) { if (wanted[id]) { wanted[id].type = type; wanted[id].qty = Number(qty) || 0; } };
  log.forEach(function (r) {
    is(String(r[0]), r[2], r[3]);
    if (r[2] === 'UNDO') first(String(r[7]), String(r[0]));
    const k = known[String(r[1])];
    if (!k) return;
    const at = ms_(r[8]);
    const note = String(r[7]);
    const sheet = r[9] === 'SHEET';
    const names = function (fields) { return !sheet || new RegExp('(^|, )(' + fields + ') ').test(note); };
    if (r[2] === 'ADJUST' && note === HAND_EDIT) k.typedAt = Math.max(k.typedAt, at);
    if (movesPlace_({ type: r[2] }) || (sheet && r[2] === 'EDIT' && names('Location'))) k.placeAt = Math.max(k.placeAt, at);
    if (r[2] === 'RESERVE' || (sheet && r[2] === 'EDIT' && names('ReservedFor'))) k.reserveAt = Math.max(k.reserveAt, at);
    if (r[2] === 'EDIT' && names('Category|Code|Size|Unit')) k.editAt = Math.max(k.editAt, at);
  });
  moves.forEach(function (m) {
    is(String(m.id), m.type, m.qty);
    if (m.type === 'UNDO') first(String(m.reference), String(m.id));
  });
  known.undone = wanted;
  return known;
}

function movesPlace_(m) { return m.type === 'MOVE' || m.type === 'RETURN'; }
function customerNameKey_(v) { return String(v || '').trim().toLowerCase().replace(/\s+/g, ' '); }

/** The Applied cell after [moves]: what is counted in the row and was not in the log when this sync began. */
function applied_(before, moves, logged) {
  return String(before || '').split(' ').filter(function (a) { return a && !logged[a.split('=')[0]]; })
    .concat(moves.map(function (m) { return String(m.id); })).join(' ');
}

// How long a request stays with the phone that is answering it. It normally ends at once, with the answer.
const CLAIM_SECONDS = 3600;

/**
 * Before an admin answers a request, their phone asks for it here and gets it for an hour, so two admins on two
 * phones cannot both carry it out. [req.release] gives it back when the phone could not do it.
 */
function claim_(req) {
  const id = String(req.id || '');
  const cache = CacheService.getScriptCache();
  const holder = cache.get('claim_' + id);
  const phone = String(req.phone || req.device || '');
  if (req.release) {
    if (holder === phone) cache.remove('claim_' + id);
    return { ok: true };
  }
  const row = readAll_('Requests').filter(function (r) { return String(r[0]) === id; })[0];
  if (row && row[8] && row[8] !== 'PENDING') return { ok: true, granted: false, status: String(row[8]), decidedBy: String(row[9] || '') };
  if (holder && holder !== phone) return { ok: true, granted: false, status: 'PENDING' };
  cache.put('claim_' + id, phone, CLAIM_SECONDS);
  return { ok: true, granted: true, status: 'PENDING' };
}

// How long a letter used by two phones stays reported after they were last seen using it in turn.
const SHARED_LETTER_MS = 3 * 24 * 3600 * 1000;

/**
 * Notes that a phone synced. A letter that two phones use in turn makes the same label IDs twice, so it is
 * reported; a phone that took the letter over from one no longer used is not.
 */
function deviceSeen_(req, now) {
  const phone = String(req.phone || '');
  const rows = readAll_('Devices');
  const changed = [];
  let mine = -1;
  rows.forEach(function (r, n) {
    if (String(r[0]) === String(req.device)) { mine = n; return; }
    const phones = String(r[5] || '').split(' ').filter(String);
    if (!phone || phones.indexOf(phone) < 0) return;
    // This phone had another letter before; that one is free of it now.
    r[5] = phones.filter(function (p) { return p !== phone; }).join(' ');
    r[6] = '';
    changed.push(n);
  });
  if (mine < 0) { mine = rows.length; rows.push([String(req.device), '', '', '', 0, '', '']); }
  const old = rows[mine];
  const phones = String(old[5] || '').split(' ').filter(String);
  const shared = phone && phones.indexOf(phone) > 0 ? now : old[6];
  rows[mine] = [String(req.device), req.user || '', req.appVersion || '', date_(now), now,
    (phone ? [phone] : []).concat(phones.filter(function (p) { return p !== phone; })).slice(0, 4).join(' '), shared];
  changed.push(mine);
  writeRows_(sheet_('Devices'), rows, changed, SHEETS.Devices.length);
}

// ---------- hand edits in the sheet ----------

/**
 * Runs when someone edits the sheet by hand. Edits in the Items tab are stamped so the phones
 * pick them up on their next sync. Remaining 0 marks a package shipped; above 0 puts it back in stock.
 * A change to Remaining is logged in Movements as ADJUST.
 */
function onEdit(e) {
  const sh = e.range.getSheet();
  if (sh.getName() === 'Customers') return customersEdited_(e);
  if (sh.getName() === 'Users') return usersEdited_(e);
  if (sh.getName() === 'Groups') return catalogEdited_(e, 'Groups');
  if (sh.getName() === 'Products') return catalogEdited_(e, 'Products');
  if (sh.getName() !== 'Items') return;
  // Not while a phone is syncing, or the two would overwrite each other. If the wait is too long, the next sync
  // finds the edit by its Check.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try { itemsTyped_(e, sh); } finally { lock.releaseLock(); }
}

function itemsTyped_(e, sh) {
  const first = Math.max(2, e.range.getRow());
  const last = e.range.getLastRow();
  if (last < first) return;
  const cols = SHEETS.Items;
  const C = function (name) { return cols.indexOf(name); };
  const rows = sh.getRange(first, 1, last - first + 1, cols.length).getValues();
  const now = Date.now();
  const ids = groupIds_();
  const moves = [];
  rows.forEach(function (r) {
    if (!r[0]) return;
    const before = String(r[C('Check')] || '');
    stampItem_(r, ids, now);
    if (before) {
      editMoves_(before, r, now).forEach(function (m) { moves.push(m); });
    } else if (e.range.getNumColumns() === 1 && e.range.getColumn() === C('Remaining') + 1 && rows.length === 1) {
      // A row from before the Check column: the old value of the one edited cell says how much changed.
      const delta = (Number(e.value) || 0) - (Number(e.oldValue) || 0);
      if (delta !== 0) moves.push(sheetMove_(r, 'ADJUST', delta, HAND_EDIT, now));
    }
  });
  sh.getRange(first, 1, rows.length, cols.length).setValues(rows);
  addMoves_(moves);
  bump_();
  stockSheet_();
}

// ---------- hand edits in the Items tab ----------

// Columns a person may change by hand. Check holds them as the phones last saw them, so a change made
// while onEdit did not run (pasted, edited from another tool, a trigger that failed) is still found.
const ITEM_FIELDS = ['Category', 'Code', 'Size', 'Qty', 'Remaining', 'Unit', 'Status', 'Pallet', 'Location', 'ReservedFor'];

function itemCheck_(r) {
  return ITEM_FIELDS.map(function (n) {
    const v = r[SHEETS.Items.indexOf(n)];
    return v === null || v === undefined ? '' : String(v).trim();
  }).join('|');
}

function withCheck_(row) {
  row[SHEETS.Items.indexOf('Check')] = itemCheck_(row);
  return row;
}

/** Group names typed in Category (e.g. "PVC film") turned into group IDs (e.g. "PVC"). */
function groupIds_() {
  const ids = {};
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName('Groups')) readAll_('Groups').forEach(function (g) {
    if (!g[0]) return;
    ids[String(g[0]).trim().toLowerCase()] = String(g[0]);
    if (String(g[1]).trim()) ids[String(g[1]).trim().toLowerCase()] = String(g[0]);
  });
  return ids;
}

/** A row changed by hand: fixes the group and status, stamps it newer than any phone, and records the new Check. */
function stampItem_(r, ids, now) {
  const C = function (name) { return SHEETS.Items.indexOf(name); };
  const cat = String(r[C('Category')]).trim();
  if (cat && ids[cat.toLowerCase()]) r[C('Category')] = ids[cat.toLowerCase()];
  if (r[C('Remaining')] !== '' && !isNaN(Number(r[C('Remaining')]))) {
    const left = Number(r[C('Remaining')]);
    if (left <= 0 && r[C('Status')] === 'IN_STOCK') r[C('Status')] = 'SHIPPED';
    else if (left > 0 && r[C('Status')] === 'SHIPPED') r[C('Status')] = 'IN_STOCK';
  }
  // Never older than what a phone last wrote, even if its clock runs ahead.
  r[C('UpdatedAt')] = Math.max(now, (Number(r[C('UpdatedAt')]) || 0) + 1);
  r[C('ServerAt')] = now;
  r[C('Check')] = itemCheck_(r);
}

/** Log rows for a hand edit: ADJUST for a changed amount, EDIT naming the other changes. */
function editMoves_(before, r, now) {
  const old = before.split('|');
  const cur = itemCheck_(r).split('|');
  const moves = [];
  const changes = [];
  const remainingAt = ITEM_FIELDS.indexOf('Remaining');
  const statusAt = ITEM_FIELDS.indexOf('Status');
  const amountChanged = old[remainingAt] !== cur[remainingAt];
  if (amountChanged) {
    const delta = (Number(cur[remainingAt]) || 0) - (Number(old[remainingAt]) || 0);
    if (delta !== 0) moves.push(sheetMove_(r, 'ADJUST', delta, HAND_EDIT, now));
  }
  ITEM_FIELDS.forEach(function (n, k) {
    if (k === remainingAt || (k === statusAt && amountChanged)) return;
    if ((old[k] || '') !== (cur[k] || '')) changes.push(n + ' ' + (old[k] || '—') + ' → ' + (cur[k] || '—'));
  });
  if (changes.length) moves.push(sheetMove_(r, 'EDIT', Number(r[SHEETS.Items.indexOf('Remaining')]) || 0, changes.join(', ') + ' (sheet)', now));
  return moves;
}

function sheetMove_(r, type, qty, reference, now) {
  const C = function (name) { return SHEETS.Items.indexOf(name); };
  return [Utilities.getUuid(), r[0], type, qty, r[C('Unit')], r[C('Code')], r[C('Size')], reference, new Date(now), 'SHEET', now, 'Sheet', '', ''];
}

function addMoves_(moves) {
  if (!moves.length) return;
  const mv = sheet_('Movements');
  room_(mv, mv.getLastRow() + moves.length);
  mv.getRange(mv.getLastRow() + 1, 1, moves.length, SHEETS.Movements.length).setValues(moves);
}

/**
 * Finds rows of the Items tab changed by hand since the phones last saw them, stamps them so the phones
 * take them, and logs what changed. Rows with no Check yet only get one. Returns true when any row changed.
 */
function itemsEdited_() {
  const sh = sheet_('Items');
  const data = readAll_('Items');
  if (!data.length) return false;
  const at = SHEETS.Items.indexOf('Check');
  const ids = groupIds_();
  const now = Date.now();
  const moves = [];
  const changed = [];
  let stamped = false;
  data.forEach(function (r, n) {
    if (!String(r[0]).trim()) return;
    const before = String(r[at] || '');
    const cat = String(r[1]).trim();
    const groupTyped = cat && ids[cat.toLowerCase()] && ids[cat.toLowerCase()] !== cat;
    if (before && before === itemCheck_(r) && !groupTyped) return;
    changed.push(n);
    if (!before) { r[at] = itemCheck_(r); return; }
    stampItem_(r, ids, now);
    editMoves_(before, r, now).forEach(function (m) { moves.push(m); });
    stamped = true;
  });
  writeRows_(sh, data, changed, SHEETS.Items.length);
  addMoves_(moves);
  if (stamped) bump_();
  return stamped;
}

/**
 * Edits in the Customers tab: a name typed on a new row gets an ID; every edited row is stamped
 * so the phones take the change on their next sync.
 */
function customersEdited_(e) {
  const sh = e.range.getSheet();
  const first = Math.max(2, e.range.getRow());
  const last = e.range.getLastRow();
  if (last < first) return;
  const width = SHEETS.Customers.length;
  const rows = sh.getRange(first, 1, last - first + 1, width).getValues();
  const now = Date.now();
  rows.forEach(function (r) {
    if (!String(r[1]).trim()) return;
    if (!r[0]) {
      r[0] = Utilities.getUuid();
      r[2] = new Date(now);
      r[3] = r[3] || 'SHEET';
    }
    r[4] = yes_(r[4]);
    r[5] = Math.max(now, (Number(r[5]) || 0) + 1);
    r[6] = now;
  });
  sh.getRange(first, 1, rows.length, width).setValues(rows);
  bump_();
}

/**
 * Fallback: run this by hand from the Apps Script editor (Run > stampCustomers) if names were pasted into the
 * Customers tab but their ID and date did not fill in by themselves. It stamps every row that has a name.
 */
function stampCustomers() {
  const sh = sheet_('Customers');
  const last = sh.getLastRow();
  if (last < 2) return;
  customersEdited_({ range: { getSheet: function () { return sh; }, getRow: function () { return 2; }, getLastRow: function () { return last; } } });
}

/**
 * Edits in the Users tab: Role, CanReceive and Active can be changed by hand. New users and PINs
 * are made in the app, because the sheet only holds the PIN's hash.
 */
function usersEdited_(e) {
  const sh = e.range.getSheet();
  const first = Math.max(2, e.range.getRow());
  const last = e.range.getLastRow();
  if (last < first) return;
  const width = SHEETS.Users.length;
  const rows = sh.getRange(first, 1, last - first + 1, width).getValues();
  const now = Date.now();
  rows.forEach(function (r) {
    if (!r[0]) return;
    r[2] = String(r[2]).trim().toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER';
    r[3] = yes_(r[3]);
    r[4] = r[4] === '' ? true : yes_(r[4]);
    r[7] = Math.max(now, (Number(r[7]) || 0) + 1);
    r[8] = now;
  });
  sh.getRange(first, 1, rows.length, width).setValues(rows);
  bump_();
}

/**
 * Edits in the Groups and Products tabs: a new row gets an ID, Hidden becomes TRUE/FALSE, and every
 * edited row is stamped so the phones take the change on their next sync.
 */
function catalogEdited_(e, name) {
  const sh = e.range.getSheet();
  const first = Math.max(2, e.range.getRow());
  const last = e.range.getLastRow();
  if (last < first) return;
  const cols = SHEETS[name];
  const C = function (n) { return cols.indexOf(n); };
  const rows = sh.getRange(first, 1, last - first + 1, cols.length).getValues();
  const now = Date.now();
  rows.forEach(function (r) {
    if (name === 'Groups') {
      if (!String(r[C('Name')]).trim()) return;
      if (!r[0]) r[0] = 'G_' + String(r[C('Name')]).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
      if (!String(r[C('Unit')]).trim()) r[C('Unit')] = 'pcs';
      if (!String(r[C('Pack')]).trim()) r[C('Pack')] = 'pack';
    } else {
      if (!String(r[C('Code')]).trim()) return;
      if (!r[0]) r[0] = 'P_' + Utilities.getUuid().replace(/-/g, '').slice(0, 20);
      if (!String(r[C('Group')]).trim()) r[C('Group')] = 'OTHER';
    }
    r[C('Hidden')] = yes_(r[C('Hidden')]);
    r[C('UpdatedAt')] = Math.max(now, (Number(r[C('UpdatedAt')]) || 0) + 1);
    r[C('ServerAt')] = now;
  });
  sh.getRange(first, 1, rows.length, cols.length).setValues(rows);
  bump_();
  // Group names and minimums show in the Stock and Low stock tabs.
  stockSheet_();
}

/** Tells open apps (through `poll`) that something changed and they should sync. */
function bump_() {
  PropertiesService.getScriptProperties().setProperty('ZINAX_REV', String(Date.now()));
}

/** The code that lets someone create the first admin, or reset a PIN, from the app. Made once. */
function adminCode_() {
  const props = PropertiesService.getScriptProperties();
  let code = props.getProperty('ZINAX_ADMIN_CODE');
  if (!code) {
    code = Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase();
    props.setProperty('ZINAX_ADMIN_CODE', code);
  }
  return code;
}

// ---------- sheet helpers ----------

function sheet_(name) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  const headers = SHEETS[name];
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0 || sh.getRange(1, 1).getValue() !== headers[0]) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
    TEXT_COLUMNS[name].forEach(function (col) {
      const c = headers.indexOf(col) + 1;
      sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@');
    });
  } else if (sh.getLastColumn() < headers.length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  }
  return sh;
}

function readAll_(name) {
  const sh = sheet_(name);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, SHEETS[name].length).getValues();
}

/**
 * Insert or replace rows by ID. A row is replaced only when the incoming UpdatedAt is not older,
 * and never when [keep] says the existing row must stay.
 */
/** [carry]: columns kept only in the sheet (typed there by hand); a row sent by a phone keeps their old values. */
function upsert_(name, objects, toRow, updatedIdx, keep, carry) {
  if (!objects.length) return;
  const sh = sheet_(name);
  const width = SHEETS[name].length;
  const data = readAll_(name);
  const index = {};
  data.forEach(function (r, i) { index[String(r[0])] = i; });
  const changed = [];
  objects.forEach(function (o) {
    const row = toRow(o);
    const i = index[String(row[0])];
    if (i === undefined) {
      index[String(row[0])] = data.length;
      changed.push(data.length);
      data.push(row);
    } else if (Number(data[i][updatedIdx]) <= Number(row[updatedIdx]) && !(keep && keep(data[i], row))) {
      (carry || []).forEach(function (c) { row[c] = data[i][c]; });
      data[i] = row;
      changed.push(i);
    }
  });
  writeRows_(sh, data, changed, width);
}

/**
 * Writes rows [changed] (positions in [data], which starts at row 2) and leaves the others alone, so something
 * typed in another row at the same moment is kept. Many scattered rows go in one write, which is much faster.
 */
function writeRows_(sh, data, changed, width) {
  if (!changed.length) return;
  room_(sh, data.length + 1);
  const at = changed.slice().sort(function (a, b) { return a - b; }).filter(function (n, k, all) { return !k || n !== all[k - 1]; });
  const runs = [];
  at.forEach(function (n) {
    const run = runs[runs.length - 1];
    if (run && run[1] === n - 1) run[1] = n; else runs.push([n, n]);
  });
  (runs.length > 80 ? [[at[0], at[at.length - 1]]] : runs).forEach(function (run) {
    sh.getRange(run[0] + 2, 1, run[1] - run[0] + 1, width).setValues(data.slice(run[0], run[1] + 1));
  });
}

function appendNew_(name, objects, toRow) {
  if (!objects.length) return;
  const sh = sheet_(name);
  const seen = {};
  readAll_(name).forEach(function (r) { seen[String(r[0])] = true; });
  const rows = objects.filter(function (o) { return !seen[String(o.id)]; }).map(toRow);
  if (rows.length) { room_(sh, sh.getLastRow() + rows.length); sh.getRange(sh.getLastRow() + 1, 1, rows.length, SHEETS[name].length).setValues(rows); }
}

/** Adds rows at the end of [sh] when it has fewer than [last], so a write never falls off the bottom of the tab. */
function room_(sh, last) {
  const max = sh.getMaxRows();
  if (last > max) sh.insertRowsAfter(max, last - max);
}

function changed_(name, since) {
  const at = SHEETS[name].indexOf('ServerAt');
  return readAll_(name).filter(function (r) { return Number(r[at]) > since; });
}

/** Code sort: by category, then numeric codes as numbers, then text. */
function byCode_(a, b, catIdx, codeIdx) {
  if (a[catIdx] !== b[catIdx]) return a[catIdx] < b[catIdx] ? -1 : 1;
  const na = Number(a[codeIdx]), nb = Number(b[codeIdx]);
  if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
  return String(a[codeIdx]) < String(b[codeIdx]) ? -1 : String(a[codeIdx]) > String(b[codeIdx]) ? 1 : 0;
}

/**
 * Rebuilds the two summary tabs from Items:
 * Stock, one row per code with where it is kept, and By location, one row per location and code.
 */
function stockSheet_() {
  const ss = SpreadsheetApp.getActive();
  const NONE = 'No location';
  const groups = {};
  const places = {};
  // Show group names instead of IDs when the Groups tab has them.
  const groupName = {};
  if (ss.getSheetByName('Groups')) readAll_('Groups').forEach(function (g) { if (g[0]) groupName[String(g[0])] = String(g[1] || g[0]); });
  // Minimum stock per product (one per size), as in the Low stock tab.
  const minOf = {};
  if (ss.getSheetByName('Products')) readAll_('Products').forEach(function (p) {
    if (!String(p[2]).trim() || yes_(p[7]) || !(Number(p[10]) > 0)) return;
    const k = productKey_(p[1], p[2], '', p[4]);
    (minOf[k] = minOf[k] || []).push({ size: String(p[3]).trim(), min: Number(p[10]) });
  });
  const bySize = stockBySize_(ss);
  readAll_('Items').forEach(function (r) {
    if (r[7] !== 'IN_STOCK') return;
    const cat = groupName[String(r[1])] || r[1];
    const size = String(r[3]).trim();
    // All sizes of a code are added up together, as on the Stock screen of the app, unless the group is StockBySize.
    const split = !!bySize[String(r[1])];
    const key = [cat, r[2], r[6]].concat(split ? [sizeKey_(size)] : []).join('|');
    if (!groups[key]) {
      const mins = (minOf[productKey_(r[1], r[2], '', r[6])] || []).filter(function (m) { return !split || sizeKey_(m.size) === sizeKey_(size); });
      groups[key] = { row: [cat, r[2], '', r[6], 0, 0], where: {}, open: 0, sizes: {}, mins: mins };
    }
    const g = groups[key];
    g.sizes[size] = (g.sizes[size] || 0) + (Number(r[5]) || 0);
    const loc = String(r[13] || '').trim() || NONE;
    g.row[4] += 1;
    g.row[5] += Number(r[5]) || 0;
    if ((Number(r[5]) || 0) < (Number(r[4]) || 0) - 1e-6) g.open += 1;
    g.where[loc] = (g.where[loc] || 0) + 1;
    const pkey = [loc, key].join('|');
    if (!places[pkey]) places[pkey] = [loc, cat, r[2], {}, r[6], 0, 0];
    places[pkey][3][size] = true;
    places[pkey][5] += 1;
    places[pkey][6] += Number(r[5]) || 0;
  });
  const updated = 'Updated ' + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm');

  const stockRows = Object.keys(groups).map(function (k) {
    const g = groups[k];
    const where = Object.keys(g.where)
      .sort(function (a, b) { return g.where[b] - g.where[a]; })
      .map(function (loc) { return loc + ': ' + g.where[loc]; })
      .join(', ');
    const total = Math.round(g.row[5] * 100) / 100;
    const sizes = Object.keys(g.sizes).filter(function (s) { return s; }).sort();
    // Minimums are per size: LOW names the sizes at or under theirs.
    const low = g.mins.filter(function (m) { return (g.sizes[m.size] || 0) <= m.min + 1e-6; });
    const min = g.mins.reduce(function (sum, m) { return sum + m.min; }, 0);
    return [g.row[0], g.row[1], sizes.join(', '), g.row[3], g.row[4], total, where, g.row[4] - g.open, g.open, min || '',
            low.length ? 'LOW' + (sizes.length > 1 ? ' ' + low.map(function (m) { return m.size; }).join(', ') : '') : ''];
  }).sort(function (a, b) { return byCode_(a, b, 0, 1); });
  // Packages of the same group, code, size and unit added up, as on the Stock screen of the app.
  writeSummary_(ss, 'Stock', 0, ['Category', 'Code', 'Size', 'Unit', 'Packages', 'Total', 'Locations', 'Full', 'Open', 'Min', 'Status'],
    stockRows, updated + ' · read only: change codes, sizes and amounts in the Items tab');
  lowSheet_(ss, groupName, updated);

  const placeRows = Object.keys(places).map(function (k) {
    const r = places[k].slice();
    r[3] = Object.keys(r[3]).filter(function (s) { return s; }).sort().join(', ');
    return r;
  }).sort(function (a, b) {
    if (a[0] !== b[0]) {
      if (a[0] === NONE) return 1;
      if (b[0] === NONE) return -1;
      return a[0] < b[0] ? -1 : 1;
    }
    return byCode_(a, b, 1, 2);
  });
  writeSummary_(ss, 'By location', 1, ['Location', 'Category', 'Code', 'Size', 'Unit', 'Packages', 'Total'], placeRows, updated);
}

/**
 * Group ID -> true for the groups whose sizes get a line each in the Stock and By location tabs. Reads the
 * StockBySize column of the Groups tab (the column after the last synced one) and writes its header when empty.
 */
function stockBySize_(ss) {
  const by = {};
  STOCK_BY_SIZE_DEFAULTS.forEach(function (id) { by[id] = true; });
  const sh = ss.getSheetByName('Groups');
  if (!sh || sh.getLastRow() < 1) return by;
  const col = SHEETS.Groups.length + 1;
  const head = String(sh.getRange(1, col).getValue()).trim();
  if (!head) sh.getRange(1, col).setValue('StockBySize').setFontWeight('bold');
  else if (head !== 'StockBySize') return by;
  if (sh.getLastRow() < 2) return by;
  sh.getRange(2, 1, sh.getLastRow() - 1, col).getValues().forEach(function (g) {
    const id = String(g[0]).trim();
    if (id && String(g[col - 1]).trim() !== '') by[id] = yes_(g[col - 1]);
  });
  return by;
}

function productKey_(group, code, size, unit) {
  return [group, String(code).trim(), String(size).trim(), String(unit).trim()].join('|').toLowerCase();
}

/** Low stock: products whose stock is at or under the MinQty set in the Products tab. Empty ones first. */
function lowSheet_(ss, groupName, updated) {
  if (!ss.getSheetByName('Products')) return;
  const key = function (g, c, s, u) { return [g, String(c).trim(), String(s).trim(), String(u).trim()].join('|').toLowerCase(); };
  const have = {};
  readAll_('Items').forEach(function (r) {
    if (r[7] !== 'IN_STOCK') return;
    const k = key(r[1], r[2], r[3], r[6]);
    if (!have[k]) have[k] = { qty: 0, n: 0 };
    have[k].qty += Number(r[5]) || 0;
    have[k].n += 1;
  });
  const rows = [];
  readAll_('Products').forEach(function (p) {
    const min = Number(p[10]) || 0;
    if (!String(p[2]).trim() || yes_(p[7]) || min <= 0) return;
    const h = have[key(p[1], p[2], p[3], p[4])] || { qty: 0, n: 0 };
    if (h.qty > min + 1e-6) return;
    rows.push([groupName[String(p[1])] || p[1], String(p[2]), String(p[3]), p[4], h.n, Math.round(h.qty * 100) / 100, min,
               Math.round(Math.max(0, min - h.qty) * 100) / 100, h.qty <= 1e-6 ? 'OUT OF STOCK' : 'LOW']);
  });
  rows.sort(function (a, b) {
    if ((a[8] === 'LOW') !== (b[8] === 'LOW')) return a[8] === 'LOW' ? 1 : -1;
    return a[5] / a[6] - b[5] / b[6];
  });
  writeSummary_(ss, 'Low stock', 1, ['Category', 'Code', 'Size', 'Unit', 'Packages', 'Have', 'Min', 'Short', 'Status'], rows, updated);
}

function writeSummary_(ss, name, position, headers, rows, updated) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name, position);
  sh.clearContents();
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sh.getRange(1, headers.length + 2).setValue(updated);
  room_(sh, rows.length + 1);
  if (rows.length) sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
  sh.setFrozenRows(1);
}

/** IDs of ship-outs, cuts and write-offs cancelled in the app: each has an UNDO row whose Reference is its ID. */
function undone_(moves) {
  const undone = {};
  moves.forEach(function (r) { if (r[2] === 'UNDO') undone[String(r[7])] = true; });
  return undone;
}

/** Out by day: what left the warehouse each day (shipped and cut), per code. Newest day first. */
function outSheet_() {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const groups = {};
  const moves = readAll_('Movements');
  const undone = undone_(moves);
  moves.forEach(function (r) {
    if ((r[2] !== 'OUT' && r[2] !== 'CUT') || undone[String(r[0])]) return;
    const day = Utilities.formatDate(new Date(ms_(r[8])), tz, 'yyyy-MM-dd');
    const key = [day, r[5], r[6], r[4]].join('|');
    if (!groups[key]) groups[key] = { row: [day, String(r[5]), String(r[6]), r[4], 0, 0], items: {}, refs: {}, by: {} };
    const g = groups[key];
    g.items[r[1]] = true;
    g.row[5] += Number(r[3]) || 0;
    if (String(r[7]).trim()) g.refs[String(r[7]).trim()] = true;
    g.by[String(r[11] || '').trim() || ('phone ' + r[9])] = true;
  });
  const rows = Object.keys(groups).map(function (k) {
    const g = groups[k];
    g.row[4] = Object.keys(g.items).length;
    return g.row.concat([Object.keys(g.refs).join(', '), Object.keys(g.by).join(', ')]);
  }).sort(function (a, b) {
    if (a[0] !== b[0]) return a[0] < b[0] ? 1 : -1;
    return byCode_(a, b, 3, 1);
  });
  writeSummary_(ss, 'Out by day', 2, ['Date', 'Code', 'Size', 'Unit', 'Packages', 'Total', 'Customer / invoice', 'By'], rows,
    'Updated ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm'));
}

/** Cuts: every cut for a customer, every short end written off and every damage report, newest first. */
function cutsSheet_() {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const moves = readAll_('Movements');
  const undone = undone_(moves);
  const rows = moves.filter(function (r) {
    return (r[2] === 'CUT' || r[2] === 'WASTE' || r[2] === 'DAMAGE' || r[2] === 'RETURN') && !undone[String(r[0])];
  }).sort(function (a, b) { return ms_(b[8]) - ms_(a[8]); }).map(function (r) {
    // A damage report has no customer; its reason (from the Reference column) takes that place.
    return [Utilities.formatDate(new Date(ms_(r[8])), tz, 'yyyy-MM-dd HH:mm'), ({ CUT: 'Cut', DAMAGE: 'Damage', RETURN: 'Return' })[r[2]] || 'Waste',
            r[2] === 'DAMAGE' ? String(r[7] || '') : String(r[12] || ''), String(r[13] || ''), String(r[5]), String(r[6]), Number(r[3]) || 0, r[4], r[1],
            String(r[11] || '').trim() || ('phone ' + r[9])];
  });
  writeSummary_(ss, 'Cuts', 3, ['Date', 'Type', 'Customer / reason', 'Invoice', 'Code', 'Size', 'Length', 'Unit', 'Roll', 'By'], rows,
    'Updated ' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm'));
}

// ---------- stock for the AI assistant ----------

/** Sizes written in different ways match: "0.30*1400", "0.30 x 1400", "0.30×1400". */
function sizeKey_(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, '').replace(/[x×]/g, '*');
}

/**
 * Can the assistant tell a customer that [req.code] is available? Free stock (in stock, not reserved) must be
 * above the quantity asked plus the BotLimit. Without a size every size of the code counts and the limits add up;
 * with a size only that size counts. A quantity in rolls or cartons is turned into the stock unit with PackQty;
 * when that is unknown the answer is "not available" so a person checks. The real figures are returned for the
 * message to the sales manager; the assistant itself is only told yes or no.
 */
function botReserved_() {
  const groupName = {};
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName('Groups')) readAll_('Groups').forEach(function (g) { if (g[0]) groupName[String(g[0])] = String(g[1] || g[0]); });
  const by = {};
  readAll_('Items').forEach(function (r) {
    const who = String(r[18] || '').trim();
    if (r[7] !== 'IN_STOCK' || !who) return;
    const code = String(r[2]).trim(), unit = String(r[6] || ''), key = code.toLowerCase() + '|' + unit;
    const e = by[key] || (by[key] = { code: code, unit: unit, reserved: 0, customers: [] });
    e.reserved = Math.round((e.reserved + (Number(r[5]) || 0)) * 100) / 100;
    if (e.customers.indexOf(who) < 0) e.customers.push(who);
  });
  return { ok: true, rows: Object.keys(by).map(function (k) { return by[k]; }) };
}

function botStock_(req) {
  if (req.reservedList) return botReserved_();
  const code = String(req.code || '').trim().toLowerCase();
  if (!code) return { ok: false, error: 'No code' };
  const ss = SpreadsheetApp.getActive();
  const groupName = {};
  const groupLimit = {};
  if (ss.getSheetByName('Groups')) readAll_('Groups').forEach(function (g) {
    if (!g[0]) return;
    groupName[String(g[0])] = String(g[1] || g[0]);
    if (Number(g[8]) > 0) groupLimit[String(g[0])] = Number(g[8]);
  });
  Object.keys(BOT_LIMIT_DEFAULTS).forEach(function (id) { if (!groupLimit[id]) groupLimit[id] = BOT_LIMIT_DEFAULTS[id]; });
  const wantCat = String(req.category || '').trim().toLowerCase();
  const catOk = function (id) {
    return !wantCat || String(id).toLowerCase() === wantCat || String(groupName[id] || '').toLowerCase() === wantCat;
  };
  const wantSize = req.size ? sizeKey_(req.size) : '';

  const products = (ss.getSheetByName('Products') ? readAll_('Products') : []).filter(function (p) {
    return String(p[2]).trim().toLowerCase() === code && !yes_(p[7]) && catOk(String(p[1]));
  });
  const items = readAll_('Items').filter(function (r) {
    return r[7] === 'IN_STOCK' && String(r[2]).trim().toLowerCase() === code && catOk(String(r[1]));
  });
  const cats = {};
  products.forEach(function (p) { cats[String(p[1])] = true; });
  items.forEach(function (r) { cats[String(r[1])] = true; });
  const catList = Object.keys(cats);
  if (!catList.length) return { ok: true, found: false, code: req.code };
  if (catList.length > 1) {
    return { ok: true, found: true, ambiguous: true, categories: catList.map(function (c) { return groupName[c] || c; }) };
  }
  const cat = catList[0];

  const sizeItems = items.filter(function (r) { return !wantSize || sizeKey_(r[3]) === wantSize; });
  const sizeProducts = products.filter(function (p) { return !wantSize || sizeKey_(p[3]) === wantSize; });
  if (wantSize && !sizeItems.length && !sizeProducts.length) {
    return { ok: true, found: true, sizeFound: false, code: req.code, size: req.size, category: groupName[cat] || cat,
             sizes: Object.keys(items.reduce(function (m, r) { m[String(r[3])] = true; return m; }, {})) };
  }
  const unit = String((sizeItems[0] || [])[6] || (sizeProducts[0] || [])[4] || '');
  const free = sizeItems.filter(function (r) { return !String(r[18] || '').trim(); });
  const reserved = sizeItems.filter(function (r) { return String(r[18] || '').trim(); });
  const sum = function (list) { return Math.round(list.reduce(function (s, r) { return s + (Number(r[5]) || 0); }, 0) * 100) / 100; };

  // A BotLimit typed on a product (code and size) counts per size and they add up; with none, the group's limit
  // applies once to the whole code.
  const sizes = {};
  sizeItems.forEach(function (r) { sizes[sizeKey_(r[3])] = String(r[3]); });
  sizeProducts.forEach(function (p) { sizes[sizeKey_(p[3])] = String(p[3]); });
  const own = function (k) {
    const p = sizeProducts.filter(function (x) { return sizeKey_(x[3]) === k; })[0];
    return p && Number(p[11]) > 0 ? Number(p[11]) : 0;
  };
  const limitOf = function (k) { return own(k) || groupLimit[cat] || 0; };
  const owned = Object.keys(sizes).filter(function (k) { return own(k) > 0; });
  const limit = owned.length ? owned.reduce(function (s, k) { return s + own(k); }, 0) : (groupLimit[cat] || 0);

  let asked = Number(req.qty) > 0 ? Number(req.qty) : 0;
  let qtyChecked = true;
  const qtyUnit = String(req.qtyUnit || '').trim().toLowerCase();
  if (asked && qtyUnit && qtyUnit !== String(unit).toLowerCase()) {
    // Rolls, cartons or packs: PackQty says how much one holds.
    const packs = sizeProducts.map(function (p) { return Number(p[5]) || 0; }).filter(function (q) { return q > 0; });
    if (packs.length && packs.every(function (q) { return q === packs[0]; })) asked = asked * packs[0];
    else qtyChecked = false;
  }
  const freeQty = sum(free);
  const available = qtyChecked && freeQty > asked + limit + 1e-6;

  const bySize = Object.keys(sizes).sort().map(function (k) {
    const list = free.filter(function (r) { return sizeKey_(r[3]) === k; });
    const open = list.filter(function (r) { return (Number(r[5]) || 0) < (Number(r[4]) || 0) - 1e-6; }).length;
    const places = {};
    list.forEach(function (r) { places[String(r[13] || '').trim() || 'No location'] = true; });
    // Full packages grouped by their size, and the remaining amount of every opened package.
    const isOpen = function (r) { return (Number(r[5]) || 0) < (Number(r[4]) || 0) - 1e-6; };
    const packMap = {};
    list.filter(function (r) { return !isOpen(r); }).forEach(function (r) { const q = Number(r[4]) || 0; packMap[q] = (packMap[q] || 0) + 1; });
    const packs = Object.keys(packMap).map(Number).sort(function (a, b) { return b - a; }).map(function (q) { return { qty: q, count: packMap[q] }; });
    const pieces = list.filter(isOpen).map(function (r) { return Math.round((Number(r[5]) || 0) * 100) / 100; });
    return { size: sizes[k], free: sum(list), packages: list.length, open: open, limit: limitOf(k), packs: packs, pieces: pieces,
             reserved: sum(reserved.filter(function (r) { return sizeKey_(r[3]) === k; })), locations: Object.keys(places) };
  });
  const where = {};
  free.forEach(function (r) { const l = String(r[13] || '').trim() || 'No location'; where[l] = (where[l] || 0) + 1; });
  return {
    ok: true, found: true, code: String((sizeItems[0] || sizeProducts[0] || [])[2] || req.code), category: groupName[cat] || cat,
    size: req.size || '', unit: unit, available: available, qtyChecked: qtyChecked,
    asked: Number(req.qty) || 0, askedUnit: qtyUnit || unit, askedInUnit: asked,
    free: freeQty, reserved: sum(reserved), limit: limit, sizes: bySize,
    locations: Object.keys(where).map(function (l) { return l + ': ' + where[l]; }),
    note: (sizeProducts[0] || [])[6] || '',
  };
}

/**
 * Goods that left the warehouse between two days (shipped and cut, undone ones left out), for the AI assistant's
 * staff. Read-only. Request: from and to as yyyy-MM-dd (both days included, in the sheet's time zone), and optionally
 * code, category (a group ID or name), customer (part of the name) and detail (also return the operations).
 * Answer: the totals per unit, one entry per code (total, operations, packages, main customers) and the main
 * customers overall; with detail, the latest operations.
 */
function botReport_(req) {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const from = String(req.from || '').trim(), to = String(req.to || '').trim();
  const isDay = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s); };
  if (!isDay(from) || !isDay(to)) return { ok: false, error: 'from and to must be days like 2026-10-31' };
  if (from > to) return { ok: false, error: 'from is after to' };
  const wantCode = String(req.code || '').trim().toLowerCase();
  const wantCat = String(req.category || '').trim().toLowerCase();
  const wantCustomer = String(req.customer || '').trim().toLowerCase();

  const groupName = {};
  if (ss.getSheetByName('Groups')) readAll_('Groups').forEach(function (g) { if (g[0]) groupName[String(g[0])] = String(g[1] || g[0]); });
  const catOfCode = {};
  readAll_('Items').forEach(function (r) {
    const k = String(r[2]).trim().toLowerCase();
    if (k && !catOfCode[k]) catOfCode[k] = { id: String(r[1]), name: groupName[String(r[1])] || String(r[1]) };
  });

  const moves = readAll_('Movements');
  const undone = undone_(moves);
  const totals = {}, codes = {}, customers = {}, rows = [], returnRows = [];
  let operations = 0;
  moves.forEach(function (r) {
    if (req.returns && r[2] === 'RETURN' && !undone[String(r[0])]) { // goods back in stock (asked for by the cancel check; never part of the totals)
      const rday = Utilities.formatDate(new Date(ms_(r[8])), tz, 'yyyy-MM-dd');
      if (rday >= from && rday <= to) returnRows.push({ day: rday, at: ms_(r[8]), code: String(r[5]).trim(), qty: Number(r[3]) || 0, unit: String(r[4]), customer: String(r[12] || '').trim() });
      return;
    }
    if ((r[2] !== 'OUT' && r[2] !== 'CUT') || undone[String(r[0])]) return;
    const day = Utilities.formatDate(new Date(ms_(r[8])), tz, 'yyyy-MM-dd');
    if (day < from || day > to) return;
    const code = String(r[5]).trim(), codeKey = code.toLowerCase();
    if (wantCode && codeKey !== wantCode) return;
    const cat = catOfCode[codeKey] || { id: '', name: '' };
    if (wantCat && cat.id.toLowerCase() !== wantCat && cat.name.toLowerCase() !== wantCat) return;
    const customer = String(r[12] || '').trim();
    if (wantCustomer && customer.toLowerCase().indexOf(wantCustomer) < 0) return;
    const qty = Number(r[3]) || 0, unit = String(r[4]);
    operations++;
    totals[unit] = (totals[unit] || 0) + qty;
    const ck = codeKey + '|' + unit;
    if (!codes[ck]) codes[ck] = { code: code, category: cat.name, unit: unit, total: 0, operations: 0, items: {}, customers: {} };
    const c = codes[ck];
    c.total += qty; c.operations++; c.items[String(r[1])] = true;
    const who = customer || '-';
    c.customers[who] = (c.customers[who] || 0) + qty;
    const ok = who + '|' + unit;
    if (!customers[ok]) customers[ok] = { customer: who, unit: unit, total: 0, operations: 0 };
    customers[ok].total += qty; customers[ok].operations++;
    if (req.detail) rows.push({ day: day, at: ms_(r[8]), type: String(r[2]), code: code, size: String(r[6]), qty: qty, unit: unit, customer: customer, invoice: String(r[13] || '').trim() || String(r[7] || '').trim() });
  });
  const round = function (n) { return Math.round(n * 100) / 100; };
  const top = function (map, n) {
    return Object.keys(map).map(function (k) { return { customer: k, qty: round(map[k]) }; })
      .sort(function (a, b) { return b.qty - a.qty; }).slice(0, n);
  };
  const out = {
    ok: true, from: from, to: to, operations: operations,
    totals: Object.keys(totals).map(function (u) { return { unit: u, qty: round(totals[u]) }; }),
    byCode: Object.keys(codes).map(function (k) {
      const c = codes[k];
      return { code: c.code, category: c.category, unit: c.unit, total: round(c.total), operations: c.operations,
               packages: Object.keys(c.items).length, customers: top(c.customers, 3) };
    }).sort(function (a, b) { return b.total - a.total; }),
    byCustomer: Object.keys(customers).map(function (k) {
      const c = customers[k]; return { customer: c.customer, unit: c.unit, total: round(c.total), operations: c.operations };
    }).sort(function (a, b) { return b.total - a.total; }).slice(0, 10),
  };
  if (req.detail) {
    // a day of cuts can be longer than 60 operations: the caller may ask for up to 500 (read only, nothing is written)
    out.rows = rows.sort(function (a, b) { return b.at - a.at; }).slice(0, Math.min(500, Math.max(60, Number(req.limit) || 60)));
    out.rowsTotal = rows.length;
  }
  if (req.returns) out.returns = returnRows;
  return out;
}

// ---------- nightly backup ----------

function nightlyBackup() {
  const ss = SpreadsheetApp.getActive();
  const folders = DriveApp.getFoldersByName(BACKUP_FOLDER);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(BACKUP_FOLDER);
  const tz = ss.getSpreadsheetTimeZone();
  const stamp = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HHmm');
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + ' backup ' + stamp, folder);
  PropertiesService.getScriptProperties().setProperty('ZINAX_LAST_BACKUP', String(Date.now()));

  const files = [];
  const it = folder.getFiles();
  while (it.hasNext()) files.push(it.next());
  backupsToDelete_(files.map(function (f) { return { file: f, at: f.getDateCreated().getTime() }; }), Date.now(), tz)
    .forEach(function (b) { b.file.setTrashed(true); });
}

/** Old installs still have a weekly trigger calling this until `setup` runs again. */
function weeklyBackup() { nightlyBackup(); }

/**
 * Customer names, for the assistant (owner's explicit exception to «the assistant only reads»). The only cells it can ever touch are the ones in NAME_CELLS:
 * the Name of the Customers tab, the ReservedFor of the Items tab and the Customer of the Movements tab. Modes:
 *   read   - every distinct name with the rows that hold it (Movements: only OUT and CUT rows). Changes nothing.
 *   backup - a full copy of the whole spreadsheet in the backup folder, named [req.name].
 *   apply  - [req.cells] = [{ tab, row, old, new }]: a cell is changed only if it still holds [old] exactly; nothing else is written (no other cell, no row or column added or removed,
 *            no format or formula) EXCEPT that a renamed Customers or Items row gets its UpdatedAt and ServerAt stamped and the revision bumped, as a hand edit does, so the phones pull the new name. It needs the script property ZINAX_NAMES_WRITE = on, which the owner sets by hand and removes again when done.
 */
const NAME_CELLS = { Customers: 'Name', Items: 'ReservedFor', Movements: 'Customer' };
const NAME_STAMPED = { Customers: true, Items: true }; // rows the phones pull by UpdatedAt / ServerAt (Movements are never pulled again)
const NAMES_BATCH_MAX = 200;
function botNames_(req) {
  const ss = SpreadsheetApp.getActive();
  const col = function (tab) { return SHEETS[tab].indexOf(NAME_CELLS[tab]); };
  if (req.mode === 'read') {
    const out = [];
    ['Customers', 'Items', 'Movements'].forEach(function (tab) {
      const byName = {};
      readAll_(tab).forEach(function (r, i) {
        if (tab === 'Movements' && r[2] !== 'OUT' && r[2] !== 'CUT') return;
        const name = String(r[col(tab)]);
        if (!name.trim()) return;
        (byName[name] = byName[name] || []).push(i + 2);
      });
      Object.keys(byName).forEach(function (name) { out.push({ tab: tab, column: NAME_CELLS[tab], name: name, rows: byName[name] }); });
    });
    return { ok: true, names: out };
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    if (req.mode === 'backup') {
      const folders = DriveApp.getFoldersByName(BACKUP_FOLDER);
      const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(BACKUP_FOLDER);
      const name = String(req.name || '').trim() || (ss.getName() + ' backup before names');
      const file = DriveApp.getFileById(ss.getId()).makeCopy(name, folder);
      return { ok: true, name: file.getName(), url: file.getUrl(), folder: BACKUP_FOLDER };
    }
    if (req.mode === 'apply') {
      if (PropertiesService.getScriptProperties().getProperty('ZINAX_NAMES_WRITE') !== 'on') {
        return { ok: false, error: 'Name changes are off. In Apps Script > Project Settings > Script properties add ZINAX_NAMES_WRITE = on (and remove it when done).' };
      }
      const cells = Array.isArray(req.cells) ? req.cells : [];
      if (cells.length > NAMES_BATCH_MAX) return { ok: false, error: 'Too many cells in one request (max ' + NAMES_BATCH_MAX + ').' };
      const applied = []; const skipped = []; let stamped = false;
      cells.forEach(function (c) {
        const tab = String(c.tab); const row = Number(c.row);
        if (!NAME_CELLS[tab] || !(row >= 2) || !String(c.new || '').trim()) { skipped.push({ tab: tab, row: row, why: 'not a name cell' }); return; }
        const sh = ss.getSheetByName(tab);
        const cell = sh ? sh.getRange(row, col(tab) + 1) : null;
        if (!cell) { skipped.push({ tab: tab, row: row, why: 'no such tab' }); return; }
        const now = String(cell.getValue());
        if (now !== String(c.old)) { skipped.push({ tab: tab, row: row, why: 'the cell now holds a different value', now: now }); return; }
        cell.setValue(String(c.new));
        if (NAME_STAMPED[tab]) { // exactly what a hand edit does (customersEdited_): the phones pull a customer or an item only when its UpdatedAt / ServerAt are newer, else they never see the new name
          const upAt = SHEETS[tab].indexOf('UpdatedAt') + 1; const srvAt = SHEETS[tab].indexOf('ServerAt') + 1;
          const stamp = Date.now();
          sh.getRange(row, upAt).setValue(Math.max(stamp, (Number(sh.getRange(row, upAt).getValue()) || 0) + 1));
          sh.getRange(row, srvAt).setValue(stamp);
          stamped = true;
        }
        applied.push({ tab: tab, row: row });
      });
      if (stamped) bump_();
      SpreadsheetApp.flush();
      return { ok: true, applied: applied, skipped: skipped };
    }
    return { ok: false, error: 'Unknown names mode' };
  } catch (err) {
    return { ok: false, error: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

/** Makes a backup now, e.g. before a big change in the sheet. */
function backupNow() { nightlyBackup(); }

/** Rebuilds the Stock, By location and Low stock tabs from Items (after changing StockBySize, say). Changes no data. */
function refreshStock() { stockSheet_(); }

/** Copies past the retention: older than BACKUP_DAYS, except the first of each month for BACKUP_MONTHS months. */
function backupsToDelete_(backups, now, tz) {
  const day = 24 * 3600 * 1000;
  const keptMonths = {};
  return backups.slice().sort(function (a, b) { return a.at - b.at; }).filter(function (b) {
    if (now - b.at <= BACKUP_DAYS * day) return false;
    if (now - b.at > (BACKUP_MONTHS * 31 + BACKUP_DAYS) * day) return true;
    const month = Utilities.formatDate(new Date(b.at), tz, 'yyyy-MM');
    if (keptMonths[month]) return true;
    keptMonths[month] = true;
    return false;
  });
}

// ---------- values ----------

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function date_(ms) { return ms ? new Date(Number(ms)) : ''; }
function ms_(v) { return v instanceof Date ? v.getTime() : Number(v) || 0; }
function num_(v) { return v === '' || v === null || isNaN(Number(v)) ? null : Number(v); }
function yes_(v) { return v === true || /^(true|yes|y|1|x)$/i.test(String(v).trim()); }
function blank_(v) { return v === null || v === undefined ? '' : v; }

/**
 * Zinax Stock: item names, SKUs and groups from the ARYAK list (ARYAK-Item-Names-SKU-Updated.xlsx).
 * Add it as a second file next to Code.gs in the same Apps Script project (Files > + > Script, name it Names).
 *
 * 1. Keep a full copy of the spreadsheet first: File > Make a copy (not backupNow, whose clean-up of old copies
 *    runs over the whole backup folder).
 * 2. Project Settings > Script properties: add ZINAX_NAMES_SHEET with the ID of the spreadsheet this may change
 *    (the long part of its address between /d/ and /edit). applyItemNames refuses to run on any other spreadsheet.
 * 3. Run snapshotItemsBefore: Items and Movements are copied to "Items before" and "Movements before" (only those
 *    two new tabs are written; it refuses if they are there already, so a baseline is never lost).
 * 4. Run previewItemNames: only the tab "Names check" is written; it lists what would happen, line by line.
 * 5. Run applyItemNames, then compareItemsBefore: the tab "Names compare" checks every roll by ID against
 *    "Items before" (amount, length, unit, status, place, reservation, shipment, pallet, weights, date, phone),
 *    that the old Movements rows are untouched, and that each renamed roll got exactly one EDIT row.
 *    Writes go in this order: Groups, Movements, Items, Products. An EDIT row already in Movements is not added
 *    again, so a run stopped half way leaves nothing that a second run would lose or double.
 *    Then:
 *    - Groups: Tools is added (saw blades and router bits move into it), Edge banding glue is renamed Glue
 *      (Jowat moves into it from Vacuum glue), Slide drawer is renamed Accessory. Emptied groups are hidden.
 *    - Rolls: the spellings listed in ITEM_FIXES are made the same, so one product is one line in Stock.
 *    - Products tab: every item of the list gets its Name and SKU (columns M and N), under the same code and
 *      size as its rolls; missing ones are added; catalog rows that doubled one are hidden.
 *    Every change to a roll is logged in Movements as EDIT, and the phones pick everything up on their next sync.
 *    A roll's amount and status are never changed; one whose status and amount disagree is listed as CHECK STATUS.
 */

// Group ID, Code, Size (as the rolls carry them in Zinax), Unit, Name, SKU.
const ITEM_NAMES = [
  ["EDGE_BANDING", "EB 1802", "0.8*50MM", "m", "Edge banding EB 1802 0.8*50MM", "EB 1802"],
  ["EDGE_BANDING", "EB 1804", "0.8*50MM", "m", "Edge banding EB 1804 0.8*50MM", "EB 1804"],
  ["EDGE_BANDING", "EB 1805", "0.8*50MM", "m", "Edge banding EB 1805 0.8*50MM", "EB 1805"],
  ["EDGE_BANDING", "EB 1806", "0.8*50MM", "m", "Edge banding EB 1806 0.8*50MM", "EB 1806"],
  ["EDGE_BANDING", "EB 1807", "0.8*50MM", "m", "Edge banding EB 1807 0.8*50MM", "EB 1807"],
  ["EDGE_BANDING", "EB 1808", "0.8*50MM", "m", "Edge banding EB 1808 0.8*50MM", "EB 1808"],
  ["EDGE_BANDING", "EB 1809", "0.8*50MM", "m", "Edge banding EB 1809 0.8*50MM", "EB 1809"],
  ["EDGE_BANDING", "EB 1810", "0.8*50MM", "m", "Edge banding EB 1810 0.8*50MM", "EB 1810"],
  ["EDGE_BANDING", "EB 1817", "0.8*50MM", "m", "Edge banding EB 1817 0.8*50MM", "EB 1817"],
  ["EDGE_BANDING", "EB 1818", "0.8*50MM", "m", "Edge banding EB 1818 0.8*50MM", "EB 1818"],
  ["EDGE_BANDING", "EB 1819", "0.8*50MM", "m", "Edge banding EB 1819 0.8*50MM", "EB 1819"],
  ["EDGE_BANDING", "EB 1820", "0.8*50MM", "m", "Edge banding EB 1820 0.8*50MM", "EB 1820"],
  ["EDGE_BANDING", "E 1801", "0.8*22", "m", "Edge banding E 1801 0.8*22", "E 1801"],
  ["EDGE_BANDING", "E 1802", "0.8*22", "m", "Edge banding E 1802 0.8*22", "E 1802"],
  ["EDGE_BANDING", "E 1803", "0.8*22", "m", "Edge banding E 1803 0.8*22", "E 1803"],
  ["EDGE_BANDING", "E 1804", "0.8*22", "m", "Edge banding E 1804 0.8*22", "E 1804"],
  ["EDGE_BANDING", "E 1805", "0.8*22", "m", "Edge banding E 1805 0.8*22", "E 1805"],
  ["EDGE_BANDING", "E 1806", "0.8*22", "m", "Edge banding E 1806 0.8*22", "E 1806"],
  ["EDGE_BANDING", "E 1807", "0.8*22", "m", "Edge banding E 1807 0.8*22", "E 1807"],
  ["EDGE_BANDING", "E 1809", "0.8*22", "m", "Edge banding E 1809 0.8*22", "E 1809"],
  ["EDGE_BANDING", "E 1810", "0.8*22", "m", "Edge banding E 1810 0.8*22", "E 1810"],
  ["EDGE_BANDING", "E 1811", "0.8*22", "m", "Edge banding E 1811 0.8*22", "E 1811"],
  ["EDGE_BANDING", "E 1812", "0.8*22", "m", "Edge banding E 1812 0.8*22", "E 1812"],
  ["EDGE_BANDING", "E 1813", "0.8*22", "m", "Edge banding E 1813 0.8*22", "E 1813"],
  ["EDGE_BANDING", "E 1814", "0.8*22", "m", "Edge banding E 1814 0.8*22", "E 1814"],
  ["EDGE_BANDING", "E 1815", "0.8*22", "m", "Edge banding E 1815 0.8*22", "E 1815"],
  ["EDGE_BANDING", "E 1816", "0.8*22", "m", "Edge banding E 1816 0.8*22", "E 1816"],
  ["EDGE_BANDING", "E 1817", "0.8*22", "m", "Edge banding E 1817 0.8*22", "E 1817"],
  ["EDGE_BANDING", "E 1818", "0.8*22", "m", "Edge banding E 1818 0.8*22", "E 1818"],
  ["EDGE_BANDING", "E 1819", "0.8*22", "m", "Edge banding E 1819 0.8*22", "E 1819"],
  ["EDGE_BANDING", "E 1820", "0.8*22", "m", "Edge banding E 1820 0.8*22", "E 1820"],
  ["EDGE_GLUE", "EDGE BANDING GLUE", "25KG", "kg", "EDGE BANDING GLUE", "EDGE BANDING GLUE 25KG"],
  ["PVC", "107", "0.30*1400", "m", "PVC film 107 0.30*1400", "107"],
  ["PVC", "109", "0.30*1400", "m", "PVC film 109 0.30*1400", "109"],
  ["PVC", "111", "0.30*1400", "m", "PVC film 111 0.30*1400", "111"],
  ["PVC", "112", "0.30*1400", "m", "PVC film 112 0.30*1400", "112"],
  ["PVC", "115", "0.30*1400", "m", "PVC film 115 0.30*1400", "115"],
  ["PVC", "120", "0.30*1400", "m", "PVC film 120 0.30*1400", "120"],
  ["PVC", "123", "0.30*1400", "m", "PVC film 123 0.30*1400", "123"],
  ["PVC", "124", "0.30*1400", "m", "PVC film 124 0.30*1400", "124"],
  ["PVC", "125", "0.35*1400", "m", "PVC film 125 0.35*1400", "125"],
  ["PVC", "126", "0.35*1400", "m", "PVC film 126 0.35*1400", "126"],
  ["PVC", "201", "0.35*1400", "m", "PVC film 201 0.35*1400", "201"],
  ["PVC", "202", "0.35*1400", "m", "PVC film 202 0.35*1400", "202"],
  ["PVC", "203", "0.35*1400", "m", "PVC film 203 0.35*1400", "203"],
  ["PVC", "204", "0.35*1400", "m", "PVC film 204 0.35*1400", "204"],
  ["PVC", "205", "0.35*1400", "m", "PVC film 205 0.35*1400", "205"],
  ["PVC", "207", "0.35*1400", "m", "PVC film 207 0.35*1400", "207"],
  ["PVC", "209", "0.35*1400", "m", "PVC film 209 0.35*1400", "209"],
  ["PVC", "212", "0.35*1400", "m", "PVC film 212 0.35*1400", "212"],
  ["PVC", "213", "0.35*1400", "m", "PVC film 213 0.35*1400", "213"],
  ["PVC", "214", "0.35*1400", "m", "PVC film 214 0.35*1400", "214"],
  ["PVC", "216", "0.35*1400", "m", "PVC film 216 0.35*1400", "216"],
  ["PVC", "217", "0.35*1400", "m", "PVC film 217 0.35*1400", "217"],
  ["PVC", "218", "0.35*1400", "m", "PVC film 218 0.35*1400", "218"],
  ["PVC", "219", "0.35*1400", "m", "PVC film 219 0.35*1400", "219"],
  ["PVC", "221", "0.35*1400", "m", "PVC film 221 0.35*1400", "221"],
  ["PVC", "222", "0.35*1400", "m", "PVC film 222 0.35*1400", "222"],
  ["PVC", "223", "0.35*1400", "m", "PVC film 223 0.35*1400", "223"],
  ["PVC", "224", "0.35*1400", "m", "PVC film 224 0.35*1400", "224"],
  ["PVC", "225", "0.35*1400", "m", "PVC film 225 0.35*1400", "225"],
  ["PVC", "227A", "", "m", "PVC film 227A", "227A"],
  ["PVC", "228", "0.35*1400", "m", "PVC film 228 0.35*1400", "228"],
  ["PVC", "229", "0.35*1400", "m", "PVC film 229 0.35*1400", "229"],
  ["PVC", "230", "0.35*1400", "m", "PVC film 230 0.35*1400", "230"],
  ["PVC", "231", "0.35*1400", "m", "PVC film 231 0.35*1400", "231"],
  ["PVC", "232", "0.35*1400", "m", "PVC film 232 0.35*1400", "232"],
  ["PVC", "235", "0.35*1400", "m", "PVC film 235 0.35*1400", "235"],
  ["PVC", "301", "0.30*1400", "m", "PVC film 301 0.30*1400", "301"],
  ["PVC", "303", "0.30*1400", "m", "PVC film 303 0.30*1400", "303"],
  ["PVC", "306", "0.30*1400", "m", "PVC film 306 0.30*1400", "306"],
  ["PVC", "407", "0.30*1400", "m", "PVC film 407 0.30*1400", "407"],
  ["PVC", "501", "0.35*1400", "m", "PVC film 501 0.35*1400", "501"],
  ["PVC", "502", "0.35*1400", "m", "PVC film 502 0.35*1400", "502"],
  ["PVC", "503", "0.35*1400", "m", "PVC film 503 0.35*1400", "503"],
  ["PVC", "505", "0.35*1400", "m", "PVC film 505 0.35*1400", "505"],
  ["PVC", "506", "0.35*1400", "m", "PVC film 506 0.35*1400", "506"],
  ["PVC", "507", "0.35*1400", "m", "PVC film 507 0.35*1400", "507"],
  ["PVC", "512", "0.35*1400", "m", "PVC film 512 0.35*1400", "512"],
  ["PVC", "513", "0.35*1400", "m", "PVC film 513 0.35*1400", "513"],
  ["PVC", "601", "0.30*1400", "m", "PVC film 601 0.30*1400", "601"],
  ["PVC", "602", "0.30*1400", "m", "PVC film 602 0.30*1400", "602"],
  ["PVC", "607", "0.30*1400", "m", "PVC film 607 0.30*1400", "607"],
  ["PVC", "608", "0.30*1400", "m", "PVC film 608 0.30*1400", "608"],
  ["PVC", "701", "0.35*1400", "m", "PVC film 701 0.35*1400", "701"],
  ["PVC", "702", "0.35*1400", "m", "PVC film 702 0.35*1400", "702"],
  ["PVC", "1801", "0.18*1400", "m", "PVC film 1801 0.18*1400", "1801"],
  ["PVC", "1803", "0.18*1400", "m", "PVC film 1803 0.18*1400", "1803"],
  ["PVC", "1804", "0.18*1400", "m", "PVC film 1804 0.18*1400", "1804"],
  ["PVC", "1806", "0.18*1400", "m", "PVC film 1806 0.18*1400", "1806"],
  ["PVC", "1807", "0.18*1400", "m", "PVC film 1807 0.18*1400", "1807"],
  ["PVC", "1809", "0.18*1400", "m", "PVC film 1809 0.18*1400", "1809"],
  ["PVC", "1810", "0.18*1400", "m", "PVC film 1810 0.18*1400", "1810"],
  ["PVC", "1811", "0.18*1400", "m", "PVC film 1811 0.18*1400", "1811"],
  ["PVC", "1812", "0.18*1400", "m", "PVC film 1812 0.18*1400", "1812"],
  ["PVC", "1813", "0.18*1400", "m", "PVC film 1813 0.18*1400", "1813"],
  ["PVC", "1814", "0.18*1400", "m", "PVC film 1814 0.18*1400", "1814"],
  ["PVC", "1815", "0.18*1400", "m", "PVC film 1815 0.18*1400", "1815"],
  ["PVC", "1817", "0.18*1400", "m", "PVC film 1817 0.18*1400", "1817"],
  ["PVC", "1818", "0.18*1400", "m", "PVC film 1818 0.18*1400", "1818"],
  ["PVC", "1819", "0.18*1400", "m", "PVC film 1819 0.18*1400", "1819"],
  ["PVC", "1820", "0.18*1400", "m", "PVC film 1820 0.18*1400", "1820"],
  ["EDGE_GLUE", "JOWAT GLUE", "", "kg", "JOWAT GLUE", "JOWAT GLUE"],
  ["G_TOOLS", "SAW BLADE", "120×3.0/4.0×20×24DT", "pcs", "Saw Blade 120×3.0/4.0×20×24DT", "120×3.0/4.0×20×24DT"],
  ["G_TOOLS", "SAW BLADE", "250×3.2 60BC WOOD", "pcs", "Saw Blade 250×3.2 60BC WOOD", "250×3.2 60BC WOOD"],
  ["G_TOOLS", "SAW BLADE", "250×3.2 80BT MDF", "pcs", "Saw Blade 250×3.2 80BT MDF", "250×3.2 80BT MDF"],
  ["G_TOOLS", "SAW BLADE", "300×3.2 24T WOOD", "pcs", "Saw Blade 300×3.2 24T WOOD", "300×3.2 24T WOOD"],
  ["G_TOOLS", "SAW BLADE", "300×3.2 48BC WOOD", "pcs", "Saw Blade 300×3.2 48BC WOOD", "300×3.2 48BC WOOD"],
  ["G_TOOLS", "SAW BLADE", "300×3.2 72BC WOOD", "pcs", "Saw Blade 300×3.2 72BC WOOD", "300×3.2 72BC WOOD"],
  ["G_TOOLS", "SAW BLADE", "300×3.2 96 BT MDF", "pcs", "Saw Blade 300×3.2 96 BT MDF", "300×3.2 96 BT MDF"],
  ["G_TOOLS", "SAW BLADE", "350×3.5 108BT MDF", "pcs", "Saw Blade 350×3.5 108BT MDF", "350×3.5 108BT MDF"],
  ["G_TOOLS", "ROUTER BIT", "1/2 4*20H MDF", "pcs", "Router Bit 1/2 4*20H MDF", "1/2 4*20H MDF"],
  ["G_TOOLS", "ROUTER BIT", "1/2 6*20H*3T", "pcs", "Router Bit 1/2 6*20H*3T", "1/2 6*20H*3T"],
  ["G_TOOLS", "ROUTER BIT", "1/2 6.22H Board Sizing", "pcs", "Router Bit 1/2 6.22H Board Sizing", "1/2 6.22H Board Sizing"],
  ["G_TOOLS", "ROUTER BIT", "1/2 8*20H", "pcs", "Router Bit 1/2 8*20H", "1/2 8*20H"],
  ["G_TOOLS", "ROUTER BIT", "1/2 8*20H*3T", "pcs", "Router Bit 1/2 8*20H*3T", "1/2 8*20H*3T"],
  ["G_TOOLS", "ROUTER BIT", "1/4\" W/Bearing MDF", "pcs", "Router Bit 1/4\" W/Bearing MDF", "1/4\" W/Bearing MDF"],
  ["G_SLIDE_DRAWER", "SLIDE DRAWERS", "30 cm Normal", "box", "Slide Drawer 30 cm Normal", "30 cm Normal"],
  ["G_SLIDE_DRAWER", "SLIDE DRAWERS", "35 cm SOFT CLOSE", "box", "Slide Drawer 35 cm SOFT CLOSE", "35 cm SOFT CLOSE"],
  ["G_SLIDE_DRAWER", "SLIDE DRAWERS", "45 cm SOFT CLOSE", "box", "Slide Drawer 45 cm SOFT CLOSE", "45 cm SOFT CLOSE"],
  ["G_SLIDE_DRAWER", "SLIDE DRAWERS", "50cm NORMAL", "box", "Slide Drawer 50cm NORMAL", "50cm NORMAL"],
  ["G_SLIDE_DRAWER", "SLIDE DRAWERS", "50cm SOFT CLOSE", "box", "Slide Drawer 50cm SOFT CLOSE", "50cm SOFT CLOSE"]
];

// Groups after the change. add: a new group. Others are renamed in place (their ID, which rolls carry, stays).
const GROUP_PLAN = [
  { id: 'G_TOOLS', name: 'Tools', unit: 'pcs', pack: 'piece', add: true },
  { id: 'EDGE_GLUE', name: 'Glue', unit: 'kg', pack: 'pack' },
  { id: 'G_SLIDE_DRAWER', name: 'Accessory', unit: 'box', pack: 'box' },
];
// Groups emptied into another, then hidden.
const GROUP_MERGE = { G_SAW_BLADE: 'G_TOOLS', G_ROUTER_BIT: 'G_TOOLS', VACUUM_GLUE: 'EDGE_GLUE' };
// Rolls written in two ways: [group, code, size] as found -> [code, size] to use. Group is the one before merging.
const ITEM_FIXES = [
  ['EDGE_BANDING', 'E 1801 EDGE BENDING', '0.8×22', 'E 1801', '0.8*22'],
  ['EDGE_BANDING', 'E1802', '0.8*22', 'E 1802', '0.8*22'],
  ['G_SAW_BLADE', 'SAW BLADE', '350*3.5 108 BT MDF', 'SAW BLADE', '350×3.5 108BT MDF'],
  ['PVC', '119', '0.35.1400', '119', '0.35*1400'],
  ['PVC', '108 ', '0.30*1400', '108', '0.30*1400'],
  ['VACUUM_GLUE', 'GLUE', 'JOWAT', 'JOWAT GLUE', ''],
  ['EDGE_GLUE', 'EDGE BENDING GLUE', '25', 'EDGE BANDING GLUE', '25KG'],
];

function previewItemNames() { return itemNames_(false); }

/** Runs under the same lock as the phones' sync, so the two never write at the same time. */
function applyItemNames() {
  const id = SpreadsheetApp.getActive().getId();
  const allowed = PropertiesService.getScriptProperties().getProperty('ZINAX_NAMES_SHEET');
  if (allowed !== id) {
    throw new Error('applyItemNames only runs on the spreadsheet named in the script property ZINAX_NAMES_SHEET. ' +
      'This spreadsheet is ' + id + (allowed ? ', the property names another one.' : '; the property is not set.'));
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return itemNames_(true); } finally { lock.releaseLock(); }
}

/** Makes room before writing up to row [last], so a write never falls off the end of the tab. */
function namesRoom_(sh, last) {
  const max = sh.getMaxRows();
  if (last > max) sh.insertRowsAfter(max, last - max);
}

/** Product keys compared loosely: no spaces or case, "0.18.1400" = "0.18*1400", "50MM" = "50". */
function nameKey_(group, code, size) {
  const c = String(code === null || code === undefined ? '' : code).toUpperCase().replace(/\s+/g, '');
  const s = sizeKey_(size === null || size === undefined ? '' : size).replace(/mm$/, '').replace(/\.(\d{4})$/, '*$1');
  return [group, c, s === 'none' ? '' : s].join('|');
}

function itemNames_(apply) {
  const ss = SpreadsheetApp.getActive();
  const now = Date.now();
  const report = [];
  const note = function (status, group, code, size, name, sku, where, why) { report.push([status, group, String(code), String(size), name, sku, where, why]); };
  const W = apply ? '' : 'WILL ';

  // ---- groups
  const G = SHEETS.Groups;
  const gsh = sheet_('Groups');
  const groups = readAll_('Groups');
  const gRow = {};
  groups.forEach(function (g, i) { if (g[0]) gRow[String(g[0])] = i; });
  const addGroups = [];
  GROUP_PLAN.forEach(function (p, k) {
    const i = gRow[p.id];
    if (i === undefined) {
      if (!p.add) return;
      addGroups.push([p.id, p.name, p.unit, p.pack, 7 + k, false, now, now, '']);
      note(W + 'ADD GROUP', p.name, p.id, '', '', '', 'Groups', 'New group');
      return;
    }
    const g = groups[i];
    if (String(g[1]) !== p.name || String(g[2]) !== p.unit || String(g[3]) !== p.pack || yes_(g[5])) {
      note(W + 'RENAME GROUP', p.name, p.id, '', '', '', 'Groups row ' + (i + 2), String(g[1]) + ' → ' + p.name);
      g[1] = p.name; g[2] = p.unit; g[3] = p.pack; g[5] = false;
      g[G.indexOf('UpdatedAt')] = Math.max(now, (Number(g[G.indexOf('UpdatedAt')]) || 0) + 1); g[G.indexOf('ServerAt')] = now;
    }
  });
  Object.keys(GROUP_MERGE).forEach(function (from) {
    const i = gRow[from];
    if (i === undefined || yes_(groups[i][5])) return;
    note(W + 'HIDE GROUP', String(groups[i][1]), from, '', '', '', 'Groups row ' + (i + 2), 'Its rolls move to ' + GROUP_MERGE[from]);
    groups[i][5] = true;
    groups[i][G.indexOf('UpdatedAt')] = Math.max(now, (Number(groups[i][G.indexOf('UpdatedAt')]) || 0) + 1); groups[i][G.indexOf('ServerAt')] = now;
  });

  // ---- rolls: merged groups and spelling fixes
  const I = SHEETS.Items;
  const ish = sheet_('Items');
  const items = readAll_('Items');
  const ids = groupIds_();
  const moves = [];
  const fixCount = {};
  let rolls = 0;
  items.forEach(function (r) {
    if (!String(r[0]).trim()) return;
    const before = itemCheck_(r);
    const cat = String(r[1]), code = r[2] === null ? '' : String(r[2]), size = r[3] === null ? '' : String(r[3]);
    let newCat = GROUP_MERGE[cat] || cat, newCode = code, newSize = size;
    ITEM_FIXES.forEach(function (f) {
      if (f[0] === cat && f[1] === code && f[2] === size) { newCode = f[3]; newSize = f[4]; }
    });
    if (newCat === cat && newCode === code && newSize === size) return;
    const k = [cat, code, size, newCat, newCode, newSize].join('|');
    fixCount[k] = (fixCount[k] || 0) + 1;
    rolls++;
    // Only group, code and size change here. stampItem_ would also turn IN_STOCK with nothing left into SHIPPED
    // (and the other way round); such a row is kept as it is and listed, for a person to look at.
    const status = r[I.indexOf('Status')], left = Number(r[I.indexOf('Remaining')]) || 0;
    if ((status === 'IN_STOCK' && left <= 0) || (status === 'SHIPPED' && left > 0)) {
      note('CHECK STATUS', newCat, newCode, newSize, '', '', String(r[0]), status + ' with ' + left + ' left: status and amount left as they are');
    }
    if (!apply) return;
    r[1] = newCat; r[2] = newCode; r[3] = newSize;
    stampItem_(r, ids, now);
    r[I.indexOf('Status')] = status;
    r[I.indexOf('Check')] = itemCheck_(r);
    editMoves_(before, r, now).forEach(function (m) { moves.push(m); });
  });
  Object.keys(fixCount).forEach(function (k) {
    const p = k.split('|');
    note(W + 'FIX ROLLS', p[3], p[4], p[5], '', '', fixCount[k] + ' labels',
         (p[0] !== p[3] ? 'Group ' + p[0] + ' → ' + p[3] : '') + (p[1] !== p[4] || p[2] !== p[5] ? (p[0] !== p[3] ? '; ' : '') + p[1] + ' / ' + p[2] + ' → ' + p[4] + ' / ' + p[5] : ''));
  });

  // ---- products: name and SKU, under the code and size of the rolls
  const P = SHEETS.Products;
  const NAME = P.length, SKU = P.length + 1; // columns M and N, kept by the sheet, never written by the phones
  const width = P.length + 2;
  const psh = sheet_('Products');
  const plast = psh.getLastRow();
  const prods = plast < 2 ? [] : psh.getRange(2, 1, plast - 1, width).getValues();
  const stamp = function (r) { r[P.indexOf('UpdatedAt')] = Math.max(now, (Number(r[P.indexOf('UpdatedAt')]) || 0) + 1); r[P.indexOf('ServerAt')] = now; };
  const byKey = {};
  prods.forEach(function (r, i) {
    if (!String(r[2]).trim() || yes_(r[7])) return;
    const g = GROUP_MERGE[String(r[1])] || String(r[1]);
    let code = String(r[2]);
    if (g === 'EDGE_BANDING' && /^\d+$/.test(code.trim())) code = (/22/.test(String(r[3])) ? 'E ' : 'EB ') + code.trim(); // catalog kept edge banding without E / EB
    const k = nameKey_(g, code, r[3]);
    (byKey[k] = byKey[k] || []).push(i);
  });
  // Same group and code but another size (the catalog has 203 as 0.30*1400, its rolls and the list 0.35*1400).
  const byCode = {};
  Object.keys(byKey).forEach(function (k) {
    const p = k.split('|');
    (byCode[p[0] + '|' + p[1]] = byCode[p[0] + '|' + p[1]] || []).push(k);
  });
  const exact = {};
  ITEM_NAMES.forEach(function (it) { exact[nameKey_(it[0], it[1], it[2])] = true; });
  const added = [];
  const named = {};
  let productsChanged = false;
  ITEM_NAMES.forEach(function (it) {
    const group = it[0], code = it[1], size = it[2], unit = it[3], name = it[4], sku = it[5];
    const key = nameKey_(group, code, size);
    let rows = byKey[key] || [];
    if (!rows.length) {
      const k = key.split('|');
      const other = (byCode[k[0] + '|' + k[1]] || []).filter(function (o) { return !exact[o] && byKey[o].every(function (i) { return !named[i]; }); })[0];
      if (other) rows = byKey[other];
    }
    if (!rows.length) {
      note(W + 'ADD', group, code, size, name, sku, '', 'Not in the Products tab yet');
      if (apply) added.push(['P_' + Utilities.getUuid().replace(/-/g, '').slice(0, 20), group, code, size, unit, '', '', false, now, now, '', '', name, sku]);
      return;
    }
    rows.forEach(function (i, n) {
      const r = prods[i];
      named[i] = true;
      if (n > 0) {
        note(W + 'HIDE DOUBLE', group, String(r[2]), String(r[3]), name, sku, 'row ' + (i + 2), 'Same product as row ' + (rows[0] + 2));
        if (apply) { r[7] = true; stamp(r); productsChanged = true; }
        return;
      }
      const changes = [];
      if (String(r[1]) !== group) changes.push('group ' + r[1] + ' → ' + group);
      if (String(r[2]) !== code) changes.push('code ' + r[2] + ' → ' + code);
      if (String(r[3] === null ? '' : r[3]) !== size) changes.push('size ' + r[3] + ' → ' + size);
      const fresh = changes.length || String(r[NAME]) !== name || String(r[SKU]) !== sku;
      note(changes.length ? W + 'NAME + FIX' : fresh ? W + 'NAME' : 'NAMED ALREADY', group, code, size, name, sku, 'row ' + (i + 2), changes.join('; '));
      if (!apply || !fresh) return;
      r[1] = group; r[2] = code; r[3] = size; r[NAME] = name; r[SKU] = sku;
      stamp(r);
      productsChanged = true;
    });
  });

  // ---- what is in stock but not in the list
  const listed = {};
  ITEM_NAMES.forEach(function (it) { listed[nameKey_(it[0], it[1], it[2])] = true; });
  const unlisted = {};
  items.forEach(function (r) {
    if (r[7] !== 'IN_STOCK') return;
    let cat = String(r[1]), code = String(r[2] === null ? '' : r[2]), size = String(r[3] === null ? '' : r[3]);
    if (!apply) {
      ITEM_FIXES.forEach(function (f) { if (f[0] === cat && f[1] === code && f[2] === size) { code = f[3]; size = f[4]; } });
      cat = GROUP_MERGE[cat] || cat;
    }
    const k = nameKey_(cat, code, size);
    if (listed[k]) return;
    if (!unlisted[k]) unlisted[k] = { cat: cat, code: code, size: size, n: 0, qty: 0 };
    unlisted[k].n++; unlisted[k].qty += Number(r[5]) || 0;
  });
  Object.keys(unlisted).sort().forEach(function (k) {
    const u = unlisted[k];
    note('IN STOCK, NOT IN LIST', u.cat, u.code, u.size, '', '', u.n + ' labels, ' + Math.round(u.qty * 100) / 100,
         'Has stock in Zinax but no name in the ARYAK list: add it to the list, or check the code');
  });

  if (apply) {
    const groupsChanged = report.some(function (r) { return /GROUP$/.test(r[0]); });
    if (groupsChanged) gsh.getRange(2, 1, groups.length, G.length).setValues(groups);
    if (addGroups.length) { namesRoom_(gsh, gsh.getLastRow() + addGroups.length); gsh.getRange(gsh.getLastRow() + 1, 1, addGroups.length, G.length).setValues(addGroups); }
    // Movements before Items: if the run stops between the two, the rolls still look unfixed, a second run
    // fixes them, and the EDIT rows it finds already written are not added again.
    const M = SHEETS.Movements, msh = sheet_('Movements');
    const logged = {};
    if (msh.getLastRow() > 1) {
      msh.getRange(2, 1, msh.getLastRow() - 1, M.length).getValues().forEach(function (m) {
        if (m[M.indexOf('Type')] === 'EDIT') logged[m[M.indexOf('ItemID')] + '|' + m[M.indexOf('Reference')]] = true;
      });
    }
    const fresh = moves.filter(function (m) { return !logged[m[M.indexOf('ItemID')] + '|' + m[M.indexOf('Reference')]]; });
    if (fresh.length) { namesRoom_(msh, msh.getLastRow() + fresh.length); addMoves_(fresh); }
    if (rolls) ish.getRange(2, 1, items.length, I.length).setValues(items);
    if (String(psh.getRange(1, NAME + 1).getValue()) !== 'Name') psh.getRange(1, NAME + 1, 1, 2).setValues([['Name', 'SKU']]).setFontWeight('bold');
    if (productsChanged) psh.getRange(2, 1, prods.length, width).setValues(prods);
    if (added.length) { namesRoom_(psh, psh.getLastRow() + added.length); psh.getRange(psh.getLastRow() + 1, 1, added.length, width).setValues(added); }
    if (groupsChanged || rolls || productsChanged || added.length) { bump_(); stockSheet_(); }
  }
  const order = ['CHECK STATUS', 'ADD GROUP', 'RENAME GROUP', 'HIDE GROUP', 'FIX ROLLS', 'NAME + FIX', 'NAME', 'ADD', 'HIDE DOUBLE', 'NAMED ALREADY', 'IN STOCK, NOT IN LIST'];
  const rank = function (s) { const i = order.indexOf(s.replace(/^WILL /, '')); return i < 0 ? 99 : i; };
  report.sort(function (a, b) { return rank(a[0]) - rank(b[0]); });
  writeSummary_(ss, 'Names check', 4, ['Status', 'Group', 'Code', 'Size', 'Name', 'SKU', 'Where', 'Note'], report,
    (apply ? 'Applied ' : 'Preview only: nothing was changed · ') + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm'));
  const count = {};
  report.forEach(function (r) { count[r[0]] = (count[r[0]] || 0) + 1; });
  Logger.log(JSON.stringify(count) + ' · rolls changed: ' + rolls);
  return { counts: count, rolls: rolls };
}

// ---------- checking a run, roll by roll ----------

/**
 * Copies Items and Movements to "Items before" and "Movements before". Writes nothing else. Refuses when either
 * is there already, so a baseline taken before applyItemNames is never replaced by one taken after it:
 * delete both tabs by hand to take a new one.
 */
function snapshotItemsBefore() {
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName('Items before') || ss.getSheetByName('Movements before')) {
    throw new Error('"Items before" or "Movements before" is there already. Delete both by hand to take a new baseline.');
  }
  sheet_('Items').copyTo(ss).setName('Items before');
  sheet_('Movements').copyTo(ss).setName('Movements before');
  Logger.log('Items before: ' + (ss.getSheetByName('Items before').getLastRow() - 1) + ' rows · Movements before: ' +
    (ss.getSheetByName('Movements before').getLastRow() - 1) + ' rows');
}

/**
 * Compares Items with "Items before" by ID and writes the tab "Names compare". Only group, code, size and the
 * sync stamps (UpdatedAt, ServerAt, Check) may differ; any other difference, a missing, new or doubled ID is listed.
 */
function compareItemsBefore() {
  const ss = SpreadsheetApp.getActive();
  const bsh = ss.getSheetByName('Items before');
  if (!bsh) throw new Error('Run snapshotItemsBefore first');
  const I = SHEETS.Items;
  const free = { Category: true, Code: true, Size: true, UpdatedAt: true, ServerAt: true, Check: true };
  const read = function (sh) { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, I.length).getValues(); };
  const before = read(bsh), after = readAll_('Items');
  const rows = [];
  const index = function (list, tag) {
    const m = {};
    list.forEach(function (r) { const id = String(r[0]).trim(); if (!id) return; if (m[id]) rows.push(['DOUBLE ID', id, tag, '', '']); m[id] = r; });
    return m;
  };
  const B = index(before, 'before'), A = index(after, 'after');
  const blank = function (list) { return list.filter(function (r) { return !String(r[0]).trim() && r.some(function (x) { return String(x).trim(); }); }).length; };
  if (blank(before) !== blank(after)) rows.push(['ROWS WITHOUT ID', '', '', blank(before), blank(after)]);
  let same = 0, renamed = 0;
  const renamedIds = {};
  Object.keys(B).forEach(function (id) {
    const b = B[id], a = A[id];
    if (!a) { rows.push(['MISSING AFTER', id, '', '', '']); return; }
    let bad = false, moved = false;
    I.forEach(function (col, k) {
      const x = b[k] instanceof Date ? b[k].getTime() : String(b[k]), y = a[k] instanceof Date ? a[k].getTime() : String(a[k]);
      if (x === y) return;
      if (free[col]) { if (col === 'Category' || col === 'Code' || col === 'Size') moved = true; return; }
      bad = true; rows.push(['CHANGED', id, col, String(b[k]), String(a[k])]);
    });
    if (!bad) { if (moved) renamed++; else same++; }
    // a change of more than spaces must be logged (itemCheck_ ignores spaces at the ends, and so does the log)
    if (moved && itemCheck_(b) !== itemCheck_(a)) renamedIds[id] = true;
  });
  Object.keys(A).forEach(function (id) { if (!B[id]) rows.push(['NEW AFTER', id, '', '', '']); });

  // Movements: the old rows are untouched, the new ones are one EDIT per renamed roll and nothing else.
  const M = SHEETS.Movements;
  const mb = ss.getSheetByName('Movements before');
  let added = 0;
  if (!mb) rows.push(['NO BASELINE', 'Movements before', '', '', '']);
  else {
    const readM = function (sh) { const n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, M.length).getValues(); };
    const cell = function (x) { return x instanceof Date ? String(x.getTime()) : String(x); };
    const oldM = readM(mb), newM = readAll_('Movements');
    oldM.forEach(function (m, i) {
      const n = newM[i];
      if (!n || m.map(cell).join('\u0001') !== n.map(cell).join('\u0001')) rows.push(['MOVEMENT CHANGED', String(m[0]), 'row ' + (i + 2), String(m[M.indexOf('Type')]), n ? String(n[M.indexOf('Type')]) : 'missing']);
    });
    const edits = {};
    newM.slice(oldM.length).forEach(function (m) {
      added++;
      const item = String(m[M.indexOf('ItemID')]), type = String(m[M.indexOf('Type')]);
      if (type !== 'EDIT') rows.push(['MOVEMENT NOT EDIT', item, type, '', String(m[M.indexOf('Reference')])]);
      else if (!renamedIds[item]) rows.push(['EDIT FOR ROLL NOT RENAMED', item, '', '', String(m[M.indexOf('Reference')])]);
      edits[item] = (edits[item] || 0) + 1;
    });
    Object.keys(renamedIds).forEach(function (id) {
      if (!edits[id]) rows.push(['EDIT MISSING', id, '', '', '']);
      else if (edits[id] > 1) rows.push(['EDIT DOUBLED', id, '', '', edits[id] + ' rows']);
    });
  }
  const verdict = rows.length ? rows.length + ' problems' : 'OK: no amount, status, place or other field changed; old movements untouched';
  const summary = verdict + ' · ' + Object.keys(B).length + ' rolls before, ' + Object.keys(A).length + ' after · ' + renamed + ' renamed, ' +
    same + ' untouched · ' + added + ' movements added, ' + Object.keys(renamedIds).length + ' expected';
  writeSummary_(ss, 'Names compare', 5, ['Problem', 'ID', 'Column', 'Before', 'After'], rows, summary);
  Logger.log(summary);
  return { problems: rows.length, renamed: renamed, untouched: same, movementsAdded: added, editsExpected: Object.keys(renamedIds).length };
}

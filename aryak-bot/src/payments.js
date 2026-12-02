// Payments seen in the Confirmation group (a bank credit message, «<customer> 500 received», cash, a cheque) matched against the customer's OPEN invoices in QuickBooks.
// A PROPOSAL only, read only: nothing is ever recorded in QuickBooks from here (recording a payment would be its own owner-approved job). The account numbers of the bank messages are
// never kept: only the amount.

import { CASH_OUT_KINDS, rederiveCashOut as rederiveOut } from './cashbox.js';
import { fixStoredPayments, isStatementFile } from './paymentfix.js';
import { OWN_REPLY } from './captionevents.js';
/** An old stored row whose text (or name) ends with a star is read as «no invoice needed», the star taken off the words. */
function rederiveStar(e) {
  if (!e || e.type !== 'payment' || e.noInvoice) return e;
  const words = [e.text, e.customerTyped, e.customer].filter(Boolean);
  if (!words.some((w) => isStarred(w))) return e;
  const strip = (w) => (w ? String(w).replace(STAR_END, '').trim() : w);
  return { ...e, noInvoice: true, text: strip(e.text), customer: strip(e.customer), customerTyped: strip(e.customerTyped) };
}
const rederiveCashOut = (e) => rederiveStar(rederiveOut(e));
const CASH_OUT = CASH_OUT_KINDS; // cash to the boss and salary advances are no customer payments
import fs from 'node:fs';
import path from 'node:path';
import { withEnd } from './separator.js';
import { STAR_END, isStarred, CHEQUE_WORDS, isEstimateText, isReplyFiller, matchCod, parsePaymentCaption, stripPaymentWords } from './captions.js';
import { expandRecords, sameBrandForm } from './expenses.js';
import { sameCutCustomer } from './cuts.js';

const money = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dm = (ms, timeZone) => { const [, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms)).split('-'); return `${d}/${m}`; };
const label = (i) => `${i.DocNumber || `#${i.Id}`} ${money(i.Balance)}`;

const refOf = (e) => String(e.ref || `${e.at}|${e.amount}`);

/** What the owner said about two payments with the same amount and customer: «dup» (count once) or «separate» (two payments). Kept on the server, so he is not asked again. */
export class PaymentDups {
  constructor(dir = '') {
    this.file = dir ? path.join(dir, 'qbo-payment-dups.json') : '';
    this.d = { n: 0, open: {}, answers: {} };
    try { if (this.file) Object.assign(this.d, JSON.parse(fs.readFileSync(this.file, 'utf8'))); } catch { /* none yet */ }
  }
  save() { if (!this.file) return; try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file, JSON.stringify(this.d), { mode: 0o600 }); } catch { /* best effort */ } }
  key(first, second) { return `${refOf(first)}|${refOf(second)}`; }
  /** 'dup', 'separate' or '' (not answered yet) for the pair. */
  state(first, second) { return this.d.answers[this.key(first, second)] || ''; }
  /** The code D1, D2 … of the question for this pair (the same pair keeps its code). */
  ask(first, second) {
    const key = this.key(first, second);
    const known = Object.entries(this.d.open).find(([, v]) => v === key);
    if (known) return known[0];
    this.d.n += 1; const id = `D${this.d.n}`; this.d.open[id] = key; this.save(); return id;
  }
  decide(id, verb) {
    const code = String(id || '').toUpperCase(); const key = this.d.open[code];
    if (!key) return { error: 'not found' };
    this.d.answers[key] = verb === 'dup' ? 'dup' : 'separate'; delete this.d.open[code]; this.save();
    return { verb: this.d.answers[key] };
  }
}

const cleaned = (raw) => { const clean = raw.customer ? stripPaymentWords(raw.customer) : ''; return raw.customer && !clean ? { ...raw, customer: '', pendingName: true } : { ...raw, customer: clean }; };
const recordedId = (x) => String(x.Id || `${x.TxnDate}|${x.CustomerRef?.name || ''}|${x.TotalAmt}`);

/** The QuickBooks payment the office already recorded for this message: about this amount (within 1) within 7 days before or after it, of this customer when he is named; or null. */
export function findRecorded(raw, payments, aliasOf = () => '', { unique = false } = {}) {
  const event = cleaned(raw); const amount = Number(event.amount) || 0;
  const like = (one, name) => sameCutCustomer(one, name) || sameBrandForm(one, name) || (!!aliasOf(one) && (sameCutCustomer(aliasOf(one), name) || sameBrandForm(aliasOf(one), name))); // the same rules as the received report
  const hits = expandRecords(payments).filter((x) => Math.abs(Number(x.TotalAmt) - amount) <= 1 && Math.abs(Date.parse(`${x.TxnDate}T00:00:00Z`) - event.at) <= 7 * 24 * 3600 * 1000
    && (!event.customer || event.pendingName || event.customer.split(' + ').some((one) => like(one, x.CustomerRef?.name || ''))));
  return unique && hits.length > 1 && (!event.customer || event.pendingName) ? null : hits[0] || null; // for the duplicate rule a nameless message must fit ONE payment, not several
}

/** The same amount (to the fil) on the same day, and the same named customer OR both messages resolved to the SAME QuickBooks payment; a missing or different customer is otherwise never a duplicate. */
function repeats(a, b, timeZone, payments = [], aliasOf = () => '') {
  if (!(Number(a.amount) > 0) || Math.round(Number(a.amount) * 100) !== Math.round(Number(b.amount) * 100)) return false; // an entry without a read amount is never a repeat
  const ca = a.customer ? stripPaymentWords(a.customer) : ''; const cb = b.customer ? stripPaymentWords(b.customer) : '';
  if (dm(a.at, timeZone) !== dm(b.at, timeZone) || Math.abs(a.at - b.at) >= 3 * 24 * 3600 * 1000) return false;
  if (ca && cb && !a.pendingName && !b.pendingName && sameCutCustomer(ca, cb)) return true;
  const ra = payments.length ? findRecorded(a, payments, aliasOf, { unique: true }) : null; const rb = payments.length ? findRecorded(b, payments, aliasOf, { unique: true }) : null;
  return !!(ra && rb && recordedId(ra) === recordedId(rb)); // one of them without a name: both are the receipt the office recorded once
}

/**
 * [event]: a payment event of the tracker ({ amount, kind, customer, at }). [invoices]: the OPEN invoices (Balance above zero) with CustomerRef.name. Returns the proposal as lines.
 * With a customer named: his open invoices that add up to the amount (up to four); else his open list. Without a name (a bank credit): the customers with an exact match.
 */
export function proposePayment({ event: raw, invoices, payments = [], aliasOf = () => '', timeZone = 'Asia/Dubai', lookup = new Map() }) {
  const clean = raw.customer ? stripPaymentWords(raw.customer) : '';
  const event = raw.customer && !clean ? { ...raw, customer: '', pendingName: true } : { ...raw, customer: clean }; // an event kept with «receipt + clear» as its name is a payment without a name
  const amount = Number(event.amount) || 0;
  // what the message is about: the invoice it names (looked up in QuickBooks, paid or open), the customer, and where it came from
  const first = (event.invoices || []).map((r) => lookup.get(String(r).toLowerCase())).find(Boolean);
  const who = event.customer || first?.CustomerRef?.name || '';
  const cur = event.currency || 'AED';
  const amountText = amount > 0 ? `${money(amount)} ${cur}` : 'amount not read';
  const forInv = event.invoices?.length ? ` for ${event.invoices.join(', ')}` : '';
  const when = dm(event.paidOn ? Date.parse(`${event.paidOn}T12:00:00Z`) : event.at, timeZone);
  const how = event.receipt
    ? `${amountText} — ${event.receipt} (${String(event.source || 'pdf').toUpperCase()})${forInv}${who ? `, ${who}` : ''} (${when})`
    : `${amountText} — ${event.kind === 'transfer' ? 'bank credit' : event.kind || 'payment'}${forInv}${who ? ` from ${who}` : ''} (${when})`;
  if (event.invoices?.length) { // an invoice number was given: is it paid, or what is open on it
    const lines = event.invoices.map((ref) => {
      const inv = lookup.get(String(ref).toLowerCase());
      if (!inv) return `→ ${ref} not found in QuickBooks`;
      const name = inv.CustomerRef?.name || '';
      const open = Number(inv.Balance) || 0;
      const state = open === 0 ? 'paid' : `open balance ${money(open)}${amount > 0 && Math.abs(open - amount) <= 1 ? '; this payment matches it' : ''}`;
      return `→ ${ref} (${name ? `${name}, ` : ''}total ${money(inv.TotalAmt)}) — ${state}${event.cleared ? ` (cleared ${dm(event.at, timeZone)})` : ''}`;
    });
    const recordedNow = amount > 0 ? findRecorded({ ...event, customer: who }, payments, aliasOf) : null;
    return [how, ...lines, ...(recordedNow ? [`→ already recorded in QuickBooks (payment of ${dm(Date.parse(`${recordedNow.TxnDate}T00:00:00Z`), timeZone)}${recordedNow.CustomerRef?.name ? `, ${recordedNow.CustomerRef.name}` : ''})`] : [])];
  }
  const recorded = findRecorded(event, payments, aliasOf);
  if (recorded) return [how, `→ already recorded in QuickBooks (payment of ${dm(Date.parse(`${recorded.TxnDate}T00:00:00Z`), timeZone)}${recorded.CustomerRef?.name ? `, ${recorded.CustomerRef.name}` : ''})`];
  const open = invoices.filter((i) => Number(i.Balance) > 0);
  const named = event.customer && !event.pendingName;
  const sameNamed = (inv) => event.customer.split(' + ').some((one) => sameCutCustomer(one, inv.CustomerRef?.name || '') || (!!aliasOf(one) && sameCutCustomer(aliasOf(one), inv.CustomerRef?.name || '')));
  if (named) {
    const his = open.filter(sameNamed);
    if (!his.length) return [how, '→ not found in QuickBooks payments (±7 days) and this customer has no open invoice'];
    const hit = matchCod(amount, his.map((i) => i.Balance), 1);
    if (hit) { const sum = hit.reduce((x, k) => x + Number(his[k].Balance), 0); return [how, `→ pays ${hit.map((k) => label(his[k])).join(' + ')}${Math.abs(sum - amount) > 0.05 ? ` (rounded: ${money(sum)})` : ''}`]; }
    return [how, `→ not found in QuickBooks payments (±7 days) and no open invoice of this amount. Open invoices of this customer: ${his.slice(0, 5).map(label).join(', ')}${his.length > 5 ? ` and ${his.length - 5} more` : ''}.`];
  }
  const byCustomer = new Map();
  for (const inv of open) byCustomer.set(inv.CustomerRef?.name || '?', [...(byCustomer.get(inv.CustomerRef?.name || '?') || []), inv]);
  // no name in the message: the customers whose open invoices add up to the amount, one per line, the best first (the exact amount before one dirham off, one invoice before several)
  const found = [];
  for (const [customer, list] of byCustomer) {
    const hit = matchCod(amount, list.map((i) => i.Balance), 1);
    if (hit) { const sum = hit.reduce((x, k) => x + Number(list[k].Balance), 0); found.push({ customer, text: `${hit.map((k) => label(list[k])).join(' + ')}${hit.length > 1 ? ` = ${money(sum)}` : ''}`, exact: Math.abs(sum - amount) <= 0.005, count: hit.length, diff: Math.abs(sum - amount) }); }
  }
  if (!found.length) return [how, '→ no customer name in the message, and no customer has open invoices adding up to this amount'];
  found.sort((x, y) => (x.exact === y.exact ? x.count - y.count || x.diff - y.diff || x.customer.localeCompare(y.customer) : x.exact ? -1 : 1));
  return [how, '→ no customer name in the message. Possible matches:', ...found.slice(0, 3).map((f) => `• ${f.customer} — ${f.text}`), ...(found.length > 3 ? [`• and ${found.length - 3} other customer${found.length - 3 === 1 ? '' : 's'}`] : [])];
}

/** The report: [events] with an amount, newest first, at most [max] proposals; the footer says nothing was recorded. */
export function paymentsText({ events, invoices, payments = [], aliasOf, timeZone, now = Date.now(), days = 14, max = 10, dups = new PaymentDups(''), only = '', lookup = new Map(), since = 0, questions = true }) {
  const recent = fixStoredPayments(events).map(rederiveCashOut).filter((e) => e.type === 'payment' && !e.noInvoice && !CASH_OUT.includes(e.kind) && (Number(e.amount) > 0 || e.invoices?.length || e.source === 'pdf') && !e.simulated && e.at >= since && e.at >= now - days * 24 * 3600 * 1000).sort((a, b) => b.at - a.at);
  if (!recent.length) return `No payment was seen in the Confirmation group in the last ${days} days.`;
  // two payments with the same amount and customer: the first one is listed; the second is marked and the owner is asked (his answer is kept on the server)
  const marked = new Map(); const dropped = new Set();
  recent.forEach((e, idx) => {
    const original = recent.slice(idx + 1).find((o) => repeats(e, o, timeZone, payments, aliasOf));
    if (!original) return;
    const answer = dups.state(original, e);
    if (answer === 'dup') dropped.add(e); else if (answer !== 'separate') marked.set(e, { original, id: questions ? dups.ask(original, e) : '' }); // in the end-of-day report no question is opened: the repeat is only marked
  });
  const visible = recent.filter((e) => !dropped.has(e));
  const ordered = [];
  for (const e of visible) { // the first one of a pair, then its marked repeat right under it
    if (marked.has(e)) continue;
    ordered.push(e, ...visible.filter((x) => marked.get(x)?.original === e));
  }
  for (const e of visible) if (!ordered.includes(e)) ordered.push(e);
  const shown = only ? ordered.filter((e) => refOf(e) === String(only)) : ordered;
  if (!shown.length) return '';
  const blocks = shown.slice(0, max).map((event, i) => {
    const mark = marked.get(event);
    if (!mark) return `${i + 1}. ${proposePayment({ event, invoices, payments, aliasOf, timeZone, lookup }).join('\n   ')}`;
    const at = shown.indexOf(mark.original);
    const same = `${at >= 0 && at < max ? `#${at + 1}` : 'an earlier payment'} (${dm(mark.original.at, timeZone)})`;
    const lines = questions ? [`⚠ Duplicate? same amount and customer as ${same}`, `Reply: dup #${mark.id} (count once) / separate #${mark.id} (two payments)`] : [`⚠ Possible duplicate of ${same}, check`];
    return `${i + 1}. ${[proposePayment({ event, invoices, payments, aliasOf, timeZone, lookup })[0], ...lines].join('\n   ')}`;
  });
  return [`Payments to match (${shown.length}):`, withEnd(blocks, [...(shown.length > max ? [`and ${shown.length - max} more payments`] : []), 'Proposal only — nothing was recorded in QuickBooks.'])].join('\n');
}

/**
 * Payments stored before an invoice number was told from an amount: a cash entry with no text kept whose «amount» is a whole number that is the number of an invoice of the same
 * customer in QuickBooks («9940» and inv-9940 of MUNICH DOOR KITCHEN) was the invoice number. Returns [{ ref, patch }] to apply once (the entry then carries `reparsed`).
 * [invoiceRows]: the QuickBooks invoices whose DocNumber is «inv-<amount>» of those entries. Entries with a kept text are parsed again by the current rules.
 */
export function migrateOldPayments({ events, invoiceRows = [], aliasOf = () => '', parse = null, onRow = null }) {
  const report = onRow || (() => {});
  const out = [];
  const byNumber = new Map(invoiceRows.map((r) => [String(r.DocNumber).toLowerCase(), r]));
  const skip = (e, why) => report(e, why); // every row says why it was left as it is (the owner reads this in the log)
  for (const e of events) {
    if (e.type !== 'payment') continue;
    if (e.reparsed) { skip(e, 'already re-read'); continue; }
    if (e.text && parse) { // the words are kept: read them again with today's rules
      const again = parse(e.text);
      if (again && (again.invoices?.length ? !(e.invoices || []).length : false)) { out.push({ ref: e.ref, patch: { amount: again.amount, invoices: again.invoices, noAmount: again.amount > 0 ? false : true, reparsed: true } }); skip(e, 're-read from the kept words'); } else skip(e, 'kept words give the same reading');
      continue;
    }
    if (e.source || e.receipt) { skip(e, 'a receipt entry'); continue; }
    if (e.kind !== 'cash') { skip(e, `kind is ${e.kind}, not cash`); continue; }
    if ((e.invoices || []).length) { skip(e, 'already has an invoice number'); continue; }
    const amount = Number(e.amount);
    if (!(Number.isInteger(amount) && amount >= 100 && amount <= 999999)) { skip(e, `amount ${e.amount} is not a whole number from 100`); continue; }
    const inv = byNumber.get(`inv-${amount}`);
    if (!inv) { skip(e, `no invoice inv-${amount} in QuickBooks`); continue; }
    const name = inv.CustomerRef?.name || '';
    // the stored name may still carry words of the old reading («clear MUNICH DOOR KITCHEN inv»): the payment words are taken out before the names are compared
    const typed = stripPaymentWords(e.customer || '');
    const mine = typed ? typed.split(' + ').some((one) => sameCutCustomer(one, name) || (!!aliasOf(one) && sameCutCustomer(aliasOf(one), name))) : false;
    if (!mine) { skip(e, typed ? `invoice inv-${amount} is of "${name}", not of "${typed}"` : 'no customer to compare with the invoice'); continue; } // another customer's invoice with the same digits is only a coincidence
    out.push({ ref: e.ref, patch: { amount: 0, noAmount: true, invoices: [inv.DocNumber], reparsed: true, ...(typed !== e.customer ? { customer: typed, pendingName: false } : {}) } });
    skip(e, `read as the invoice ${inv.DocNumber} of "${name}"`);
  }
  return out;
}

/**
 * The payment entries as ONE list for every report (payments, money received, the Thursday check): the same cleaned names (no «receipt + clear», «cheaque», «OMR =»), a cheque
 * recognised by its word, the same repeats dropped (a repeat the owner answered «dup» is gone; one not yet answered counts once; «separate» keeps both). Simulated entries are left out.
 */
export function sharedPaymentList({ events: storedEvents, payments = [], aliasOf = () => '', timeZone = 'Asia/Dubai', dups = new PaymentDups(''), since = 0, isKnown = () => false, raw = [], approved = () => false }) {
  const list = cleanPaymentEvents({ events: fixStoredPayments(storedEvents, timeZone, raw, approved).map(rederiveCashOut), since, isKnown }); // an old row «18000 deposit to boss» is re-read as cash to the boss, not as customer cash
  return dedupePayments(list, { payments, aliasOf, timeZone, dups });
}

/** A bank message about the CLEARING of a cheque («credited with AED 3500.00 for Outward Cheque Clearing»): not new money, the end of a cheque already received. */
export const isClearingText = (t) => /(?:cheque|chq|check)s?\s+clearance|(?:cheque|chq|check)s?\s+clearing/i.test(String(t || ''));

/** The entries as they really are, before the repeats are dropped: no estimates, no rows made by filler replies, one row for a cheque seen under its customer and its drawer. */
export function cleanPaymentEvents({ events, since = 0, isKnown = () => false }) {
  events = events.filter((e) => !(e.type === 'payment' && (OWN_REPLY.test(String(e.text || e.customer || '')) || isStatementFile(e.file)))); // the assistant's own reply or statement is never money (live 16/11)
  events = events.filter((e) => !(e.type === 'payment' && (e.kind === 'unclear' || e.kind === 'not-money'))); // the accountant (16/11): unclear until the owner says, and «not money» never is
  const FOREIGN_WORD = /\b(OMR|USD|SAR|EUR|GBP|QAR|KWD|BHD|INR)\b/i;
  // Re-derived on every read: an estimate or a quotation was never a payment; a row made from a reply of filler («plz clear it», «also this») is no payment of its own — it goes when the same
  // amount stands in the list under its real post, else it stays with no customer, cleared when the reply said so.
  const real = events.filter((e) => e.type === 'payment' && !CASH_OUT.includes(e.kind) && !e.simulated && e.at >= since && !(e.text && (isEstimateText(e.text) || isReplyFiller(e.text))));
  const fixed = [];
  for (const e of events) {
    if (e.type !== 'payment' || CASH_OUT.includes(e.kind) || e.simulated || e.at < since) continue;
    if (e.text && isEstimateText(e.text)) continue;
    if (e.text && isReplyFiller(e.text)) {
      if (real.some((o) => Math.round(Number(o.amount) * 100) === Math.round(Number(e.amount) * 100) && Math.abs(o.at - e.at) < 3 * 24 * 3600 * 1000)) continue;
      fixed.push({ ...e, customer: '', customerTyped: '', pendingName: true, ...(/clear|done|confirm/i.test(e.text) ? { cleared: true } : {}) }); continue;
    }
    if (e.customer && isReplyFiller(e.customer)) {
      // an older row made from a quote-reply: the customer is the REPLY's words («plz it») and the text is the QUOTED caption («cash from X 789.5 aed»). If the original post stands in the list (the same
      // amount that day) this row is a duplicate and goes; else it takes the customer named in the caption.
      const original = events.some((o) => o !== e && o.type === 'payment' && !o.simulated && o.customer && !isReplyFiller(o.customer) && Math.abs(Number(o.amount) - Number(e.amount)) < 0.005 && Math.abs(o.at - e.at) < 3 * 24 * 3600 * 1000);
      if (original) continue;
      const named = e.text && !isEstimateText(e.text) ? parsePaymentCaption(e.text)?.customers?.[0] || '' : '';
      fixed.push({ ...e, customer: named, customerTyped: named, pendingName: !named }); continue;
    }
    fixed.push(e);
  }
  const list = fixed.sort((a, b) => a.at - b.at).map((e) => {
    // a post that gives the dirham figure («60 omr = 567 aed», «omr = 567») is read again from its stored text: 567 AED is the amount (an event kept by an older reader may hold 60 or 567 OMR)
    const again = e.text && e.kind !== 'transfer' && FOREIGN_WORD.test(e.text) ? parsePaymentCaption(e.text) : null;
    const aedFigure = again && again.kind === 'cash' && again.amount > 0 && !again.currency && (again.foreign || /=/.test(e.text)) ? again : null;
    const c = cleaned(aedFigure ? { ...e, amount: aedFigure.amount, currency: 'AED', ...(aedFigure.foreign ? { foreign: aedFigure.foreign } : {}) } : e);
    const words = `${e.customer || ''} ${e.text || ''}`;
    const asked = aedFigure ? null : FOREIGN_WORD.exec(words);
    return { ...c, ...(c.kind === 'cash' && CHEQUE_WORDS.test(words) && !isClearingText(e.text) ? { kind: 'cheque' } : {}), ...(asked && !e.foreign && (e.currency || 'AED') === 'AED' ? { currencyMentioned: asked[1].toUpperCase() } : {}) };
  });
  // the same cheque seen twice under two names (the customer and the drawer: «AL MALTA» wrote the cheque for «AL AHLIA»): one row for the customer who is ours, the drawer beside it
  const chequeLike = (e) => e.kind === 'cheque' || e.source === 'photo' || CHEQUE_WORDS.test(e.text || ''); // a photo of a cheque has no word in it
  for (const e of list) {
    if (e.merged || !e.customer || e.pendingName || !chequeLike(e)) continue;
    const twin = list.find((o) => o !== e && !o.merged && o.customer && !o.pendingName && chequeLike(o) && (e.kind === 'cheque' || o.kind === 'cheque') && Math.round(Number(o.amount) * 100) === Math.round(Number(e.amount) * 100) && Math.abs(o.at - e.at) < 3 * 24 * 3600 * 1000
      && !sameCutCustomer(o.customer, e.customer) && isKnown(o.customer) !== isKnown(e.customer));
    if (!twin) continue;
    const keep = isKnown(e.customer) ? e : twin; const drop = keep === e ? twin : e;
    keep.drawer = drop.customer; if (drop.kind === 'cheque') keep.kind = 'cheque'; drop.merged = true;
  }
  // A cheque PHOTO whose printed name is not one of our customers is the drawer of a cheque of the same amount (±1 AED) received within 14 days, open or already cleared, whatever the day. One such
  // cheque: it becomes that cheque's drawer. Two or more: nothing is guessed, the photo stays and asks the owner (a pairing the owner accepted or refused is remembered on the photo).
  const DAY14 = 14 * 24 * 3600 * 1000;
  for (const e of list) {
    if (e.merged || e.source !== 'photo' || !e.customer || e.pendingName || isKnown(e.customer) || isClearingText(e.text)) continue;
    if (e.drawerInto) { const t = list.find((o) => o.ref === e.drawerInto && !o.merged); if (t) { t.drawer = e.customer; if (e.kind === 'cheque') t.kind = 'cheque'; e.merged = true; } continue; }
    const cands = list.filter((o) => o !== e && !o.merged && o.kind === 'cheque' && (isKnown(o.customer) || o.source !== 'photo') && o.customer && !o.pendingName && !sameCutCustomer(o.customer, e.customer) && Math.abs(Number(o.amount) - Number(e.amount)) <= 1 && Math.abs(o.at - e.at) <= DAY14 && !(e.drawerRefused || []).includes(o.ref));
    if (cands.length === 1) { cands[0].drawer = e.customer; e.merged = true; } else if (cands.length > 1) { e.kind = 'cheque'; e.drawerAsk = cands.map((o) => ({ ref: o.ref, customer: o.customer })); }
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].merged) list.splice(i, 1);
  // The bank's clearing messages (when the owner did not quote the cheque): the oldest open cheque of that amount (±1) in the last 30 days, the one with the customer's name first. Two or more
  // that fit are NOT guessed: the message is set aside and each candidate carries it as a pending clearing (the owner decides). Never a cash row.
  const DAYMS = 24 * 3600 * 1000;
  const closed = new Set(); // cheques whose bank message is already found: each has one
  for (const e of [...list]) {
    if (!isClearingText(e.text)) continue;
    const open = list.filter((o) => o !== e && o.kind === 'cheque' && !o.cleared && !isClearingText(o.text) && Math.abs(Number(o.amount) - Number(e.amount)) <= 1 && e.at - o.at <= 30 * DAYMS && o.at - e.at <= DAYMS).sort((a, b) => a.at - b.at);
    const named = open.filter((o) => e.customer && o.customer && !e.pendingName && sameCutCustomer(o.customer, e.customer));
    const pick = named.length === 1 ? named[0] : open.length === 1 ? open[0] : null;
    // a cheque the owner already marked cleared by his own word, before or after the bank wrote: the same money, never a second payment (the cheque of 21/11 credited 25/11).
    // Only when exactly one fits, no open cheque does, the names do not disagree, and the day it was cleared (when known) is near the bank's message.
    const said = open.length ? [] : list.filter((o) => o !== e && o.kind === 'cheque' && o.cleared && o.customer && !o.pendingName && !closed.has(o) && !isClearingText(o.text) && Math.abs(Number(o.amount) - Number(e.amount)) <= 1 && e.at - o.at <= 30 * DAYMS && o.at - e.at <= DAYMS
      && (!o.clearedAt || Math.abs(o.clearedAt - e.at) <= 7 * DAYMS) && (!e.customer || e.pendingName || sameCutCustomer(o.customer, e.customer)));
    if (said.length === 1) { closed.add(said[0]); list.splice(list.indexOf(e), 1); continue; }
    if (pick) { closed.add(pick); pick.cleared = true; pick.clearedAt = e.at; list.splice(list.indexOf(e), 1); } else if (open.length > 1) {
      for (const o of open) o.pendingClearing = { at: e.at, amount: Number(e.amount), count: open.length };
      list.splice(list.indexOf(e), 1);
    } else { e.kind = 'cheque'; e.cleared = true; e.clearedAt = e.at; } // no open cheque known: still a cheque, never cash
  }
  return list;
}

function dedupePayments(list, { payments, aliasOf, timeZone, dups }) {
  const kept = [];
  for (const e of list) {
    const original = e.noInvoice ? null : kept.find((o) => repeats(e, o, timeZone, payments, aliasOf)); // a starred post is never asked about
    if (original && dups.state(original, e) !== 'separate') { if (!original.customer && e.customer) { original.customer = e.customer; original.pendingName = false; } continue; } // counted once; the one that has a name keeps it
    kept.push(e);
  }
  return kept;
}

/**
 * Several messages about ONE payment (a cheque photo, the bank credit, the cash line, a document read later) are one notice: the entries of [refs] are grouped by amount (an entry
 * with no amount stands alone). For each group the entry to announce is the latest one whose customer [isKnown] (a QuickBooks customer), else the latest with a name; the other
 * names are kept, so the notice can say both (the payer we invoice may differ from the drawer of the cheque).
 */
export function groupPaymentNotices(events, refs, { isKnown = () => false } = {}) {
  const items = refs.map((r) => events.find((e) => e.type === 'payment' && e.ref === r)).filter(Boolean);
  const groups = new Map();
  for (const e of items) {
    const k = Number(e.amount) > 0 ? 'a' + Math.round(Number(e.amount)) : 'r' + e.ref;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const how = (e) => (e.source === 'pdf' ? ' (document)' : e.kind === 'cheque' ? ' (cheque)' : e.kind === 'transfer' ? ' (bank credit)' : '');
  return [...groups.values()].map((list) => {
    const named = list.filter((e) => e.customer && !e.pendingName);
    const known = named.filter((e) => isKnown(e.customer));
    const pool = known.length ? known : named.length ? named : list;
    const rep = pool[pool.length - 1];
    const others = [...new Set(list.filter((e) => e !== rep && e.customer && !e.pendingName && e.customer !== rep.customer).map((e) => e.customer + how(e)))];
    return { rep, others, refs: list.map((e) => e.ref) };
  });
}

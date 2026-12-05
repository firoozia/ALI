// A colleague who asked for an invoice writes «Yes» under its preview (live 05/12). Only the owner's yes makes an invoice, so he is told so, once per invoice.

const YES_NO = /^\s*(?:yes|yes please|ok|okay|confirm(?:ed)?|approved?|no|cancel|بله|آره|باشه|تایید|تأیید|نه)\s*[.!]?\s*$/iu;

/**
 * [text]: what he wrote; [quoted]: the text he answered (may be ''); [ids]: his own invoices still waiting (Q119 …); [told]: a Set of ids already explained.
 * Returns { id, text } to say, or null. A bare yes or no answers his only waiting invoice, or the one he quotes; never another person's.
 */
export function colleagueYesNote(text, quoted, ids, told = new Set()) {
  if (!YES_NO.test(String(text || '')) || !ids?.length) return null;
  const q = /#\s*(Q\d+)/i.exec(String(quoted || ''));
  const id = q ? (ids.includes(q[1].toUpperCase()) ? q[1].toUpperCase() : '') : (ids.length === 1 ? ids[0] : '');
  if (!id || told.has(id)) return null;
  told.add(id);
  return { id, text: `Invoice #${id} is waiting for the owner's approval: only his yes creates it. He has the preview; you will see the invoice here once he approves.` };
}

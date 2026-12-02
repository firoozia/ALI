// WhatsApp refuses an old web client version (close code 405): from 1/12 the bot tried again and again for days and stayed offline, silently.
// The current version is asked before every connection; the last good one is kept on disk for when the question itself fails.
import fs from 'node:fs';
import path from 'node:path';

const valid = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0);

/** The version to connect with: the live one, else the last good one, else null (the library's own). Never throws, never waits past [ms]. */
export async function waVersion({ fetchLatest, dir = '', ms = 8000, log = () => {} }) {
  const file = dir ? path.join(dir, 'wa-version.json') : '';
  let timer;
  try {
    const r = await Promise.race([fetchLatest(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('no answer')), ms); })]);
    if (!r?.isLatest || !valid(r.version)) throw new Error(r?.error?.message || 'no live version');
    try { if (file) fs.writeFileSync(file, JSON.stringify(r.version)); } catch { /* used now, only not kept */ }
    return r.version;
  } catch (err) {
    log(`WhatsApp version: ${err.message}; the last good one is used`);
    try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); if (valid(v)) return v; } catch { /* none kept */ }
    return null;
  } finally { clearTimeout(timer); }
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { waVersion } from '../src/waversion.js';

test('the WhatsApp version (offline since 1/12 with code 405): the live one is used and kept; a failure, a fallback or a hang uses the last good one; none kept: the library\'s own', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wav-'));
  const bad = async () => ({ version: [2, 1, 1], isLatest: false, error: new Error('blocked') });
  assert.equal(await waVersion({ fetchLatest: bad, dir }), null);
  assert.deepEqual(await waVersion({ fetchLatest: async () => ({ version: [2, 3000, 9], isLatest: true }), dir }), [2, 3000, 9]);
  assert.deepEqual(await waVersion({ fetchLatest: bad, dir }), [2, 3000, 9], 'the library\'s stale fallback is never taken');
  assert.deepEqual(await waVersion({ fetchLatest: async () => { throw new Error('net'); }, dir }), [2, 3000, 9]);
  assert.deepEqual(await waVersion({ fetchLatest: () => new Promise(() => {}), dir, ms: 20 }), [2, 3000, 9], 'never hangs the start');
  fs.writeFileSync(path.join(dir, 'wa-version.json'), '{broken');
  assert.equal(await waVersion({ fetchLatest: bad, dir }), null);
});

test('the bot connects with it and says why a connection closed', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, '..', 'src', 'index.js'), 'utf8');
  assert.match(src, /const version = await waVersion\(\{ fetchLatest: \(\) => fetchLatestWaWebVersion\(\{\}\)/);
  assert.match(src, /makeWASocket\(\{ auth: state, \.\.\.\(version \? \{ version \} : \{\}\),/);
  assert.match(src, /logger\.warn\(`WhatsApp connection closed \(code \$\{code/);
});

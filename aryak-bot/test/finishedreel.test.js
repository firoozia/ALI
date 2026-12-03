import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ffmpegPath, verticalReel } from '../src/reel.js';

const clip = async (w, h, sec) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fin-')), 'a.mp4'); execFileSync(await ffmpegPath(), ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `color=c=navy:s=${w}x${h}:r=24:d=${sec}`, '-pix_fmt', 'yuv420p', f]); return fs.readFileSync(f); };

test('a finished vertical video with its own labels is posted as it is, shorter than 15 s too (the owner, 03/12); one without labels is still dressed', async () => {
  const v = await clip(270, 480, 4);
  const asIs = await verticalReel({ video: v, seconds: 15, logo: null, codes: ['HZ825'], labels: [{ code: 'HZ825', name: 'x' }], tallLabels: false, tagline: '', line: '', music: null });
  assert.ok(asIs.equals(v));
  const dressed = await verticalReel({ video: v, seconds: 4, logo: null, codes: ['HZ825'], labels: [{ code: 'HZ825', name: 'x' }], tallLabels: true, line: 'WhatsApp +971', music: null });
  assert.ok(!dressed.equals(v));
});

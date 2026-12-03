import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VideoJobs, autoRequest } from '../src/videojobs.js';
import { withoutName, SocialDesk, SocialStore } from '../src/social.js';

const make = (o = {}) => { const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vj-')), 'q'); return { dir, q: new VideoJobs({ dir, ...o }) }; };
const pics = [{ image: Buffer.from('A') }, { image: Buffer.from('B') }, { image: Buffer.from('PHOTO') }];

test('a design waits with its prompt and its pictures in order; the video and the stills come back once', () => {
  const { dir, q } = make();
  const j = q.add({ prompt: 'PROMPT', pictures: pics, codes: ['604', '221'], labels: true, title: 'مجلس' });
  assert.equal(j.id, 'V1'); assert.deepEqual(j.pictures, ['1.jpg', '2.jpg', '3.jpg']);
  assert.equal(fs.readFileSync(path.join(dir, 'V1', '3.jpg'), 'utf8'), 'PHOTO', 'the photo is last');
  assert.deepEqual(q.take(), []);
  fs.writeFileSync(path.join(dir, 'V1', 'video.mp4'), 'VIDEO'); fs.writeFileSync(path.join(dir, 'V1', 'still1.jpg'), 'S1');
  assert.deepEqual(q.take(), [], 'a video still being copied is not read');
  fs.writeFileSync(path.join(dir, 'V1', 'done'), '');
  const [r] = q.take();
  assert.equal(r.video.toString(), 'VIDEO'); assert.equal(r.stills.length, 1); assert.deepEqual(r.job.codes, ['604', '221']);
  assert.deepEqual(q.take(), []); assert.equal(q.waiting().length, 0);
  assert.equal(q.add({ prompt: 'x' }).id, 'V2');
});

test('a failure is told once with the parts for making it by hand; a job waiting too long is told once; old ones are cleaned', () => {
  let t = 0;
  const { dir, q } = make({ now: () => t });
  q.add({ prompt: 'PROMPT', pictures: pics });
  fs.writeFileSync(path.join(dir, 'V1', 'failed.txt'), 'سهم امروز تمام شد');
  assert.match(q.take()[0].failed, /سهم/); assert.deepEqual(q.take(), []);
  assert.equal(q.parts('V1').prompt, 'PROMPT'); assert.equal(q.parts('V1').pictures[2].toString(), 'PHOTO');
  q.add({ prompt: 'late' });
  t = 4 * 3600 * 1000;
  assert.equal(q.take()[0].late, true); assert.deepEqual(q.take(), []);
  fs.writeFileSync(path.join(dir, 'V2', 'done'), '');
  assert.match(q.take()[0].failed, /نرسید/, 'done without a video is a failure, never an empty post');
  t = 20 * 24 * 3600 * 1000; q.take();
  assert.deepEqual(q.list(), []);
  fs.mkdirSync(path.join(dir, 'V9')); assert.deepEqual(q.take(), [], 'a half-written folder is no job');
});

test('the limit of Gemini (the owner, 03/12): the job waits, he is told once for each wait, and it is not late while it waits', () => {
  let t = 0;
  const { dir, q } = make({ now: () => t });
  q.add({ prompt: 'P' });
  const wait = (until) => fs.writeFileSync(path.join(dir, 'V1', 'wait.json'), JSON.stringify({ until }));
  wait(5 * 3600 * 1000);
  assert.equal(q.take()[0].until, 5 * 3600 * 1000); assert.deepEqual(q.take(), []);
  t = 4 * 3600 * 1000; assert.deepEqual(q.take(), [], 'not late');
  t = 6 * 3600 * 1000; assert.deepEqual(q.take(), [], 'its turn came an hour ago');
  wait(10 * 3600 * 1000); assert.equal(q.take()[0].until, 10 * 3600 * 1000);
  assert.equal(q.waiting().length, 1);
  fs.writeFileSync(path.join(dir, 'V1', 'video.mp4'), 'V'); fs.writeFileSync(path.join(dir, 'V1', 'done'), '');
  assert.equal(q.take()[0].video.toString(), 'V');
});

test('«آتوسا ساخت خودکار روشن»', () => {
  const a = (t) => autoRequest(withoutName(t));
  assert.equal(a('آتوسا ساخت خودکار روشن'), 'on'); assert.equal(a('اتوسا، ساخت خودکار رو خاموش کن'), 'off'); assert.equal(a('آتوسا ساخت خودکار؟'), 'ask');
  assert.equal(a('آتوسا طرح'), ''); assert.equal(a('آتوسا ساخت خودکار را از فردا بگو چطور است'), '');
});

test('the post of a queued video names the colours of its own design, not of the newest one', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vjd-'));
  const d = new SocialDesk({ client: { hasFb: false, hasIg: false }, store: new SocialStore(''), catalogDir: dir, mediaDir: dir, cfg: {}, imager: { enabled: false }, write: async () => 'caption' });
  const ff = (await import('ffmpeg-static')).default;
  const { execFileSync } = await import('node:child_process');
  const f = path.join(dir, 'v.mp4');
  execFileSync(ff, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=180x320:d=2', '-f', 'lavfi', '-i', 'anullsrc', '-shortest', '-pix_fmt', 'yuv420p', f]);
  d.store.d.geminiLast = { codes: ['999'], at: d.now(), labels: true };
  const seen = [];
  d.draftPost = async (o) => { seen.push(o.facts); return 'text'; };
  await d.draftVideoPost({ video: fs.readFileSync(f), made: { codes: ['604', '221'], labels: true } });
  assert.match(seen[0], /«Code 604», «Code 221»/); assert.doesNotMatch(seen[0], /999/);
});

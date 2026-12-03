// The queue of videos (the owner, 03/12: «Atossa does the whole process»): each design waits here in a folder of its own with the prompt and the
// pictures in order. The owner's laptop makes the video in his own Gemini app (no paid key) and puts it back; Atossa sends it to him with a draft
// post. Nothing is posted before his yes. A failure is told to him; when his Gemini limit is reached the job waits and is made later (03/12).
import fs from 'node:fs';
import path from 'node:path';

const HOUR = 3600 * 1000;
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

export class VideoJobs {
  constructor({ dir, now = Date.now, waitMs = 3 * HOUR, keepMs = 14 * 24 * HOUR }) { Object.assign(this, { dir, now, waitMs, keepMs }); }
  file(id, name) { return path.join(this.dir, id, name); }
  save(job) { const f = this.file(job.id, 'job.json'); fs.writeFileSync(`${f}.tmp`, JSON.stringify(job, null, 1)); fs.renameSync(`${f}.tmp`, f); }
  list() {
    let names = [];
    try { names = fs.readdirSync(this.dir).filter((n) => /^V\d+$/.test(n)); } catch { /* no job yet */ }
    return names.map((n) => read(this.file(n, 'job.json'))).filter(Boolean).sort((a, b) => a.at - b.at);
  }
  /** A design joins the queue. pictures: in the order Gemini gets them. The job file is written last: a half-written folder is no job. */
  add({ prompt, pictures = [], codes = [], labels = true, title = '' }) {
    fs.mkdirSync(this.dir, { recursive: true });
    const n = Math.max(0, ...fs.readdirSync(this.dir).map((x) => Number(/^V(\d+)$/.exec(x)?.[1] || 0))) + 1;
    const id = `V${n}`;
    fs.mkdirSync(path.join(this.dir, id));
    fs.writeFileSync(this.file(id, 'prompt.txt'), prompt);
    const files = pictures.map((p, i) => { const name = `${i + 1}.jpg`; fs.writeFileSync(this.file(id, name), p.image); return name; });
    const job = { id, at: this.now(), state: 'waiting', codes, labels, title, pictures: files };
    this.save(job);
    return job;
  }
  /** What the laptop put back since the last look: [{ job, video, stills }], [{ job, failed }], [{ job, until }] (the limit) or [{ job, late: true }] (told once). Each is marked before it is told. */
  take() {
    const out = [];
    for (const job of this.list()) {
      const has = (n) => fs.existsSync(this.file(job.id, n));
      if (job.state === 'waiting' && has('done')) {
        const stills = [1, 2, 3, 4].map((i) => this.file(job.id, `still${i}.jpg`)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f));
        const video = has('video.mp4') ? fs.readFileSync(this.file(job.id, 'video.mp4')) : null;
        job.state = video?.length ? 'sent' : 'failed'; this.save(job);
        out.push(video?.length ? { job, video, stills } : { job, failed: 'فایل ویدیو نرسید.' });
      } else if (job.state === 'waiting' && has('failed.txt')) {
        job.state = 'failed'; this.save(job);
        out.push({ job, failed: fs.readFileSync(this.file(job.id, 'failed.txt'), 'utf8').trim().slice(0, 400) || 'علت نوشته نشد.' });
      } else if (job.state === 'waiting' && has('wait.json') && (read(this.file(job.id, 'wait.json'))?.until || 0) > this.now()) {
        const { until } = read(this.file(job.id, 'wait.json'));
        if (job.until !== until) { job.until = until; this.save(job); out.push({ job, until }); }
      } else if (job.state === 'waiting' && !job.late && this.now() - Math.max(job.at, job.until || 0) > this.waitMs) {
        job.late = true; this.save(job);
        out.push({ job, late: true });
      } else if (job.state !== 'waiting' && this.now() - job.at > this.keepMs) fs.rmSync(path.join(this.dir, job.id), { recursive: true, force: true });
    }
    return out;
  }
  waiting() { return this.list().filter((j) => j.state === 'waiting'); }
  /** The pictures and the prompt of a job, to make the video by hand. */
  parts(id) {
    const job = read(this.file(id, 'job.json'));
    return { prompt: fs.readFileSync(this.file(id, 'prompt.txt'), 'utf8'), pictures: (job?.pictures || []).map((n) => fs.readFileSync(this.file(id, n))) };
  }
}

/** «ساخت خودکار روشن» / «ساخت خودکار خاموش» / «ساخت خودکار» (how it stands): 'on' | 'off' | 'ask' | '' */
export function autoRequest(text) {
  const m = /^(?:ساخت|ویدیو|ویدئو)\s*(?:ی\s*)?خودکار\s*(?:رو|را)?\s*(روشن|خاموش)?\s*(?:کن|شود|باشد)?\s*[.!؟?]?$/.exec(String(text || '').trim());
  return m ? (m[1] === 'روشن' ? 'on' : m[1] === 'خاموش' ? 'off' : 'ask') : '';
}

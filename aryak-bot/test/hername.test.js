import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/social.js';
import { callsHer } from '../src/staff.js';

test('a command with her name in front is the same command (03/12: since 25/11 her chat answers only to her name, and «آتوسا طرح» was no design)', () => {
  const same = { designRequest: 'طرح مجلس', catalogRequest: 'پست کاتالوگ ۲۱۲', conceptsRequest: 'پیشنهاد اچ‌زد ۵ آشپزخانه', conceptChoice: 'شماره ۲ روشن‌تر', inspirationRequest: 'الهام آشپزخانه', postRequest: 'پست ریلز', designEditRequest: 'تغییر پست ۳۳ روشن‌تر', retouchRequest: 'رتوش پست ۲۵ نور', reelRequest: 'ریلز پست ۲۴', approveDesignRequest: 'تایید پست ۴۰', parseSocialCommand: 'بله پست ۳۳' };
  for (const [f, t] of Object.entries(same)) {
    const plain = s[f](t);
    assert.ok(plain, f);
    for (const n of ['آتوسا ', 'اتوسا ', 'آتوسا، ', 'آتوسا جان ', 'آتوسا\n']) { assert.deepEqual(s[f](n + t), plain, `${f}: ${n}`); assert.ok(callsHer({ text: n + t, names: ['آتوسا'] }) || n.startsWith('ا')); }
  }
});

test('«طرح» in the owner\'s ways of saying it', () => {
  for (const t of ['آتوسا طرح', 'آتوسا یک طرح بده', 'اتوسا یه طرح جدید بساز', 'آتوسا طرح بده', 'پیشنهاد طرح']) assert.deepEqual(s.designRequest(t), { code: '', note: '' }, t);
  assert.deepEqual(s.designRequest('آتوسا طرح مجلس عربی'), { code: '', note: 'مجلس عربی' });
  assert.deepEqual(s.designRequest('آتوسا طرح ۸۳۲ کمد دیواری'), { code: '832', note: 'کمد دیواری' });
  assert.equal(s.designRequest('آتوسا فاکتور بده'), null);
  assert.equal(s.designRequest('آتوسا'), null);
});

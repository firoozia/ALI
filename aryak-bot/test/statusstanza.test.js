import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import makeWASocket, { decodeBinaryNode, initAuthCreds } from 'baileys';
import { answerStatuses, isStatusPost } from '../src/statusstanza.js';

const silent = { level: 'silent', child: () => silent, trace() {}, debug() {}, info() {}, warn() {}, error() {} };
const settle = (ms = 80) => new Promise((r) => setTimeout(r, ms));

/** A real library socket that reaches nobody: what it would send is kept. */
function offlineSocket() {
  const kept = {};
  const keys = {
    get: async (type, ids) => Object.fromEntries(ids.filter((id) => kept[type]?.[id]).map((id) => [id, kept[type][id]])),
    set: async (data) => { for (const t in data) Object.assign(kept[t] ||= {}, data[t]); },
  };
  const creds = { ...initAuthCreds(), me: { id: '1234567890:1@s.whatsapp.net', name: 'T' } };
  const sock = makeWASocket({ auth: { creds, keys }, logger: silent, waWebSocketUrl: 'ws://127.0.0.1:9', markOnlineOnConnect: false });
  const frames = [];
  Object.defineProperty(sock.ws, 'isOpen', { get: () => true });
  sock.ws.socket.send = (data, cb) => { frames.push(Buffer.from(data)); cb?.(); };
  const sent = async () => {
    const out = [];
    for (const f of frames) for (const at of [0, 4]) if (f.readUIntBE(at, 3) === f.length - at - 3) { out.push(await decodeBinaryNode(f.subarray(at + 3))); break; }
    return out;
  };
  return { sock, sent };
}
const story = (attrs) => ({ tag: 'status', attrs: { from: 'status@broadcast', participant: '100000000000000@lid', type: 'media', t: '1700000000', ...attrs }, content: [] });
const answered = (nodes, id) => nodes.find((n) => n.attrs.id === id);

test('an unanswered status is what the library does by itself; with the repair it is answered, live and from the backlog', async () => {
  const bare = offlineSocket();
  bare.sock.ws.emit('CB:status', story({ id: 'S0' }));
  await settle();
  assert.equal(answered(await bare.sent(), 'S0'), undefined);

  const { sock, sent } = offlineSocket();
  assert.equal(answerStatuses(sock.ws), true);
  assert.equal(answerStatuses(sock.ws), false); // once per connection, and never on a library that knows the stanza
  sock.ws.emit('CB:status', story({ id: 'S1' }));
  sock.ws.emit('CB:status', story({ id: 'S2', offline: '1' }));
  await settle();
  const nodes = await sent();
  for (const id of ['S1', 'S2']) {
    const n = answered(nodes, id);
    assert.equal(n?.tag, 'ack'); assert.equal(n.attrs.class, 'status');
    assert.equal(n.attrs.to, 'status@broadcast'); assert.equal(n.attrs.participant, '100000000000000@lid');
  }
});

test('a status is never read as a message; a group and a private chat are', () => {
  assert.equal(isStatusPost({ key: { remoteJid: 'status@broadcast' } }), true);
  assert.equal(isStatusPost({ key: { remoteJid: '120@g.us' } }), false);
  assert.equal(isStatusPost({ key: { remoteJid: '971@s.whatsapp.net' } }), false);
  assert.equal(isStatusPost({}), false);
  assert.equal(answerStatuses(undefined), false);
  assert.equal(answerStatuses(new EventEmitter()), true);
});

// WhatsApp sends the contacts' statuses (stories) as a <status> stanza since the end of November 2026, not as a <message> any more. Baileys 7.0.0-rc14 does not
// know it and never answers it: after a restart the server then holds EVERY message behind the unanswered statuses (11/12 from 10:28 to 18:26 and 12/12 from
// 13:24 UTC: connected, sending, deaf), and it closes the connection every 50 minutes («Stream Errored (ack)»).
// The repair is the one of Baileys 7.0.1 (PR 2958): a <status> takes the way of a <message>, so it is receipted or acked as class "status".

/** Hands every <status> stanza to the library's message path. Nothing to do when the library already knows the stanza. @returns true when it was needed. */
export function answerStatuses(ws) {
  if (!ws?.on || ws.listenerCount('CB:status') > 0) return false;
  ws.on('CB:status', (node) => { ws.emit('CB:message', node); });
  return true;
}

/** A contact's status is no message to this account: it is answered to the server and never read, recorded or replied to. */
export const isStatusPost = (raw) => raw?.key?.remoteJid === 'status@broadcast';

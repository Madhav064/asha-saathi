// Offline support. ASHAs often work with weak or no network, so:
//  * the last families / visits / summary are kept on the phone,
//  * visits saved without network wait in a queue on the phone,
//  * the queue is sent when the network is back (the server ignores repeats,
//    because every visit carries a client_id).

import { api, getAshaId } from './api.js';

const key = (kind) => `asha-saathi:${kind}:${getAshaId() ?? 'none'}`;
const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full: skip cache */ }
};

// ---- cache of the last good data ------------------------------------------

export const cache = {
  save: (data) => write(key('cache'), { ...data, savedAt: Date.now() }),
  load: () => read(key('cache'), null),
};

// ---- queue of visits waiting to be sent ------------------------------------

export const queue = {
  list: () => read(key('queue'), []),
  add(visit) {
    const q = queue.list().filter((v) => v.client_id !== visit.client_id);
    q.push({ ...visit, queuedAt: Date.now() });
    write(key('queue'), q);
    window.dispatchEvent(new Event('asha-queue'));
  },
  remove(clientId) {
    write(key('queue'), queue.list().filter((v) => v.client_id !== clientId));
    window.dispatchEvent(new Event('asha-queue'));
  },
};

let flushing = false;

/** Try to send every queued visit. Returns how many were sent. */
export async function flushQueue() {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const v of queue.list()) {
      const { queuedAt: _q, ...payload } = v;
      try {
        await api.saveVisit(payload);
        queue.remove(v.client_id);
        sent++;
      } catch (err) {
        if (err.offline) break; // still offline: try again later
        queue.remove(v.client_id); // rejected by the server (e.g. invalid): don't retry forever
      }
    }
  } finally {
    flushing = false;
  }
  return sent;
}

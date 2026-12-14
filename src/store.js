import { openDB } from "idb";
import { readLocal } from "./migrate";
const connection = openDB("kkc-raffle", 1, {
  upgrade(db) {
    db.createObjectStore("event");
  },
});
let channel;
try {
  if (typeof BroadcastChannel !== "undefined")
    channel = new BroadcastChannel("kkc-raffle");
} catch {
  /* Use local storage events when cross-context messaging is disabled. */
}
const key = "kkc-event-revision";
let snapshot;
const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const get = () => snapshot;
export const report = (e) =>
  window.dispatchEvent(
    new CustomEvent("notice", { detail: e.message || String(e) }),
  );
function publish(data) {
  snapshot = data;
  listeners.forEach((f) => f());
}
// A unique revision avoids cloning a fresh React tree when the same committed
// state is observed again after tab switches or delayed notifications.
const unchanged = (raw) =>
  !!raw?.revision && raw.revision === snapshot?.revision;
export async function load() {
  const db = await connection;
  const raw = await db.get("event", 1);
  if (unchanged(raw)) return;
  const data = readLocal(raw);
  if (raw && raw.version !== data.version) {
    // Read again under the write lock. Another organizer may have migrated first.
    if (!(await change(() => {}, true)))
      throw Error("Migration could not be saved.");
    return;
  }
  publish(data);
}
function refresh() {
  load().catch(report);
}
if (channel) channel.onmessage = refresh;
else
  window.addEventListener("storage", (e) => {
    if (e.key === key) refresh();
  });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) refresh();
});

// Read metadata and files under one readonly lock, then encode outside it.
export async function readSnapshot(slots) {
  const tx = (await connection).transaction("event");
  const db = readLocal(await tx.store.get(1));
  if (db.active || db.result)
    throw Error("Finish the open draw before exporting a backup.");
  const files = {};
  for (const slot of slots)
    if (db.sounds?.[slot]?.id)
      files[slot] = await tx.store.get("sound:" + slot);
  await tx.done;
  delete db.revision;
  return { db, files };
}
export async function readSound(slot) {
  return (await connection).get("event", "sound:" + slot);
}
// Audio blobs use separate keys, so reading or pausing a race never clones them.
// Apply changes to both metadata and bytes in the same IndexedDB transaction.
export async function change(fn, control = false, files = {}) {
  let tx, data;
  try {
    const db = await connection;
    tx = db.transaction("event", "readwrite");
    const raw = await tx.store.get(1);
    data = unchanged(raw) ? raw : readLocal(raw);
    if (!control && (data.active || data.result))
      throw Error("Finish the open draw before editing.");
    if (fn(data) === false) {
      await tx.done;
      return false;
    }
    for (const [slot, file] of Object.entries(files)) {
      if (file) await tx.store.put(file, "sound:" + slot);
      else await tx.store.delete("sound:" + slot);
    }
    data.revision = crypto.randomUUID();
    await tx.store.put(data, 1);
    await tx.done;
  } catch (e) {
    if (tx) {
      try {
        tx.abort();
      } catch {
        /* Already closed. */
      }
      await tx.done.catch(() => {});
    }
    report(
      e.name === "QuotaExceededError"
        ? "Storage is full. The change was not saved. Free disk space and retry without clearing site data."
        : e,
    );
    return false;
  }
  publish(data);
  try {
    if (channel) channel.postMessage("update");
    else localStorage.setItem(key, data.revision);
  } catch {
    report("Saved locally. Refresh other windows to synchronize.");
  }
  return true;
}

import { openDB } from "idb";
import { readLocal } from "./migrate";
const connection = openDB("kkc-raffle", 1, {
  upgrade(db) {
    db.createObjectStore("event");
  },
});
const channel = new BroadcastChannel("kkc-raffle");
// Clear the retired form in each tab, including tabs opened during migration.
try {
  sessionStorage.removeItem("prizeDraft");
} catch {
  /* Session storage may be disabled. */
}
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
export async function load() {
  const db = await connection;
  const tx = db.transaction("event", "readwrite");
  const raw = await tx.store.get(1);
  const data = readLocal(raw);
  if (raw && raw.version !== data.version) await tx.store.put(data, 1);
  await tx.done;
  publish(data);
}
channel.onmessage = () => load().catch(report);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) load().catch(report);
});
// Read the latest state and commit the entire draw in a single cross-tab transaction.
export async function readSound(slot) {
  return (await connection).get("event", "sound:" + slot);
}
// Audio blobs use separate keys, so reading or pausing a race never clones them.
// Apply changes to both metadata and bytes in the same IndexedDB transaction.
export async function change(fn, control = false, files = {}) {
  try {
    const db = await connection,
      tx = db.transaction("event", "readwrite");
    const data = readLocal(await tx.store.get(1));
    if (!control && (data.active || data.result))
      throw Error("Finish the open draw before editing.");
    if (fn(data) === false) return false;
    for (const [slot, file] of Object.entries(files)) {
      if (file) await tx.store.put(file, "sound:" + slot);
      else await tx.store.delete("sound:" + slot);
    }
    await tx.store.put(data, 1);
    await tx.done;
    publish(data);
    channel.postMessage("update");
    return true;
  } catch (e) {
    report(e);
    return false;
  }
}

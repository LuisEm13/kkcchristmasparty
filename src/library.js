import { readSound, change } from "./store";
export const cues = {
  christmas: "Christmas instrumental",
  suspense: "Final 10 seconds",
  tick: "Clock tick",
  spin: "Wheel launch",
  click: "Wheel click",
  cheer: "Final crowd cheer",
  countdown: "Countdown beep",
  whistle: "Starting whistle",
  water: "River ambience",
  quack: "Duck quack",
  chime: "Winner chime",
  celebration: "Grand celebration",
  drumroll: "Reveal drumroll",
  applause: "Applause",
};
export const slots = Object.keys(cues);
export const musicCue = (slot) => slot === "christmas" || slot === "suspense";
export const defaults = () =>
  Object.fromEntries(slots.map((key) => [key, null]));
export const signature = (db) =>
  slots.map((key) => db.sounds?.[key]?.id || "-").join("/");
const cache = new Map();
export function buffer(ctx, slot, custom) {
  const id = custom?.id || slot;
  const old = cache.get(slot);
  if (old?.id === id) return old.promise;
  const promise = (async () => {
    const file = custom?.id
      ? await readSound(slot)
      : await fetch("/audio/" + slot + ".wav");
    if (!file || file.ok === false) throw Error("Cannot load " + cues[slot]);
    return ctx.decodeAudioData(await file.arrayBuffer());
  })();
  cache.set(slot, { id, promise });
  promise.catch(() => {
    if (cache.get(slot)?.promise === promise) cache.delete(slot);
  });
  return promise;
}
export async function decodeFile(file) {
  if (!/\.(mp3|wav|ogg)$/i.test(file.name))
    throw Error("Choose an MP3, WAV or OGG file.");
  try {
    const decoder = new OfflineAudioContext(2, 1, 44100);
    const decoded = await decoder.decodeAudioData(await file.arrayBuffer());
    if (!decoded.length) throw Error();
    return decoded;
  } catch {
    throw Error(
      "Cannot play this file. Check the recording or try a different audio codec.",
    );
  }
}
export async function upload(slot, file) {
  const decoded = await decodeFile(file);
  const id = crypto.randomUUID();
  const ok = await change(
    (d) => {
      d.sounds ??= {};
      d.sounds[slot] = {
        id,
        name: file.name,
        duration: decoded.duration,
        muted: !!d.sounds[slot]?.muted,
      };
    },
    false,
    { [slot]: file },
  );
  if (ok) cache.set(slot, { id, promise: Promise.resolve(decoded) });
  return ok;
}
export function resetSound(slot) {
  cache.delete(slot);
  return change(
    (d) => {
      if (d.sounds) delete d.sounds[slot];
    },
    false,
    { [slot]: null },
  );
}
export function resetLibrary() {
  cache.clear();
  return change(
    (d) => {
      d.sounds = {};
    },
    false,
    defaults(),
  );
}
export function toggleSound(slot) {
  return change((d) => {
    d.sounds ??= {};
    const entry = (d.sounds[slot] ??= {});
    entry.muted = !entry.muted;
  });
}
function encode(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export async function backup(db) {
  const audioFiles = {};
  for (const key of slots)
    if (db.sounds?.[key]?.id) {
      const file = await readSound(key);
      if (!file)
        throw Error(
          "Missing " + cues[key] + ". Reset or replace it before exporting.",
        );
      audioFiles[key] = await encode(file);
    }
  return JSON.stringify({ ...db, audioFiles });
}
export async function restoreFiles(data) {
  const files = defaults(),
    sounds = {};
  for (const key of slots) {
    const entry = data.sounds?.[key];
    if (!entry) continue;
    const muted = !!entry.muted;
    if (!entry.id) {
      sounds[key] = { muted };
      continue;
    }
    const url = data.audioFiles?.[key];
    if (typeof url !== "string" || !/^data:[^,]*;base64,/.test(url))
      throw Error();
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (x) =>
      x.charCodeAt(0),
    );
    const file = new File([bytes], entry.name, {
      type: url.slice(5, url.indexOf(";")),
    });
    const result = await decodeFile(file);
    files[key] = file;
    sounds[key] = {
      id: crypto.randomUUID(),
      name: file.name,
      duration: result.duration,
      muted,
    };
  }
  data.sounds = sounds;
  delete data.audioFiles;
  cache.clear();
  return files;
}

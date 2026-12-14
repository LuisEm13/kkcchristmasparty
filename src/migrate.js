import { defaults, historyEntry, initial } from "./model.js";

function check(ok) {
  if (!ok) throw Error("Invalid or unsupported event data.");
}
const text = (x) => typeof x === "string";
const id = (x) => text(x) && !!x.trim();
const positive = (x) => Number.isSafeInteger(x) && x > 0;
const object = (x) => x && typeof x === "object" && !Array.isArray(x);
const pick = (obj, keys) =>
  Object.fromEntries(
    keys.filter((k) => Object.hasOwn(obj, k)).map((k) => [k, obj[k]]),
  );

// Version 1 stored the full draw on each result. Only carry over fields
// that are still used, keeping participant identity separate from history.
function convert(raw) {
  const legacy = raw.version === 1;
  const multi = raw.version === 3;
  check(legacy || raw.version === 2 || multi);
  const d = initial(),
    s = raw.settings,
    c = raw.config;
  check(
    object(s) &&
      object(c) &&
      Array.isArray(raw.history) &&
      Array.isArray(raw.people),
  );
  check(
    Object.keys(defaults).every(
      (k) =>
        (!multi && k === "sameGame") ||
        (legacy && ["exclude", "board", "individual"].includes(k)) ||
        typeof s[k] === typeof defaults[k],
    ),
  );
  check(
    positive(s.count) &&
      positive(s.duration) &&
      [s.music, s.sfx].every((n) => n >= 0 && n <= 100),
  );
  check(
    [s.logo, s.background].every(
      (x) => !x || /^data:image\/(png|jpeg|webp);base64,/.test(x),
    ),
  );
  check(text(c.title) && Array.isArray(c.omit) && c.omit.every(id));
  check(
    ["music", "sfx", "fullscreen", "exclude"].every(
      (k) => !(k in c) || typeof c[k] === "boolean",
    ),
  );
  check(
    ["count", "duration"].every(
      (k) => !(k in c) || text(c[k]) || Number.isFinite(c[k]),
    ),
  );
  Object.assign(d.settings, pick(s, Object.keys(defaults)));
  Object.assign(
    d.config,
    pick(c, [
      "title",
      "omit",
      "count",
      "duration",
      "music",
      "sfx",
      "fullscreen",
      "exclude",
    ]),
  );
  if (legacy) {
    d.settings.exclude = s.rule !== 1;
    d.settings.board = c.board ?? true;
    d.settings.individual = c.individual ?? false;
    if (c.rule !== undefined) d.config.exclude = c.rule !== 1;
  }
  if (!multi) {
    d.settings.sameGame = false;
    if (d.config.exclude !== undefined) d.settings.exclude = d.config.exclude;
  } else {
    const w = raw.wheel;
    check(
      object(w) &&
        Array.isArray(w.omit) &&
        w.omit.every(id) &&
        (text(w.count) || positive(w.count)) &&
        ["auto", "music", "sfx"].every((k) => typeof w[k] === "boolean") &&
        (!("fullscreen" in w) || typeof w.fullscreen === "boolean"),
    );
    d.wheel = pick(w, ["count", "omit", "auto", "music", "sfx", "fullscreen"]);
    if ("displayOrder" in w) {
      check(Array.isArray(w.displayOrder) && w.displayOrder.every(id));
      d.wheel.displayOrder = [...new Set(w.displayOrder)];
    }
  }
  delete d.config.exclude;
  d.mute = !!raw.mute;
  d.sounds = raw.sounds ?? {};
  check(object(d.sounds));
  for (const sound of Object.values(d.sounds)) {
    check(
      object(sound) &&
        (sound.muted === undefined || typeof sound.muted === "boolean"),
    );
    if (sound.id !== undefined)
      check(
        id(sound.id) &&
          id(sound.name) &&
          Number.isFinite(sound.duration) &&
          sound.duration > 0,
      );
  }
  const size = raw.history.length;
  const raceNumber = (n) => positive(n) && n <= size;
  const roster = new Map();
  const wins = new Map();
  for (const p of raw.people) {
    check(
      id(p.id) &&
        id(p.name) &&
        Number.isInteger(p.look) &&
        typeof p.enabled === "boolean" &&
        !roster.has(p.id),
    );
    const person = { ...pick(p, ["id", "name", "look", "enabled"]), wins: [] };
    if (!legacy) {
      check(Array.isArray(p.wins) && p.wins.every(raceNumber));
      check(new Set(p.wins).size === p.wins.length);
      for (const n of p.wins) wins.set(n, (wins.get(n) || 0) + 1);
      person.wins = p.wins;
      if (p.restoredThrough !== undefined) {
        check(p.restoredThrough === 0 || raceNumber(p.restoredThrough));
        person.restoredThrough = p.restoredThrough;
      }
    }
    roster.set(p.id, { person, restored: new Set(legacy ? p.restored : []) });
    d.people.push(person);
  }
  if (!legacy) {
    check(object(raw.voids));
    for (const [key, reason] of Object.entries(raw.voids)) {
      check(raceNumber(+key) && String(+key) === key && id(reason));
      d.voids[key] = reason;
    }
  }
  const title = (r, n) => (legacy && r.title === "Race " + n ? "" : r.title);
  const ids = new Set();
  d.history = raw.history.map((r, i) => {
    const n = size - i;
    check(
      (legacy ? id(r.id) : r.number === n) &&
        (r.title === undefined || text(r.title)) &&
        (text(r.date) || Number.isFinite(r.date)) &&
        Number.isFinite(new Date(r.date).getTime()),
    );
    const game = multi ? r.game : "race";
    if (r.id !== undefined) {
      check(id(r.id) && !ids.has(r.id));
      ids.add(r.id);
    }
    if (legacy)
      check(
        Array.isArray(r.winners) &&
          new Set(r.winners.map((w) => w.id)).size === r.winners.length,
      );
    check((wins.get(n) || 0) <= r.count);
    check(game === "wheel" || game === "race");
    check(
      positive(r.count) &&
        (game === "wheel" || positive(r.duration)) &&
        positive(r.total) &&
        r.total >= r.count &&
        Array.isArray(r.winners) &&
        r.count === r.winners.length,
    );
    if (legacy && r.void) {
      check(id(r.void));
      d.voids[n] = r.void;
    }
    r.winners.forEach((w, index) => {
      check(id(w.name) && w.place === index + 1);
      if (!legacy) return;
      check(id(w.id));
      const entry = roster.get(w.id);
      if (entry && !entry.restored.has(r.id)) entry.person.wins.push(n);
    });
    return historyEntry({ ...r, game, title: title(r, n) }, n);
  });
  if (raw.active) {
    const a = raw.active,
      number = a.demo ? 0 : size + 1;
    check(
      id(a.id) &&
        Array.isArray(a.order) &&
        positive(a.count) &&
        a.count <= a.order.length &&
        positive(a.duration),
    );
    d.active = {
      ...pick(a, [
        "id",
        "demo",
        "duration",
        "count",
        "started",
        "paused",
        "music",
        "sfx",
        "board",
        "individual",
      ]),
      number,
      title: title(a, number) || "",
      game: "race",
      order: a.order.map((p) =>
        pick(p, ["id", "name", "look", "lane", "duplicate"]),
      ),
    };
  }
  if (raw.result) {
    const result = raw.result,
      r = result.record,
      number = r.demo ? 0 : size;
    d.result = {
      ...pick(result, ["shown", "previous", "revealAt"]),
      record: {
        ...pick(r, [
          "id",
          "demo",
          "date",
          "total",
          "duration",
          "count",
          "music",
          "sfx",
        ]),
        number,
        game: "race",
        title: title(r, number) || "",
        winners: r.winners.map((w) => pick(w, ["name", "place", "look"])),
      },
    };
  }
  return d;
}

function validateSpin(a) {
  check(
    Number.isInteger(a.index) &&
      a.index >= 0 &&
      a.index < a.count &&
      typeof a.landed === "boolean",
  );
  if (a.landed) check(Number.isFinite(a.revealed));
  if (a.offset !== undefined)
    check(Number.isFinite(a.offset) && Math.abs(a.offset) < 0.5);
  if (a.displayOrder)
    check(
      Array.isArray(a.displayOrder) &&
        a.displayOrder.every(id) &&
        new Set(a.displayOrder).size === a.displayOrder.length,
    );
}
function validateDraw(d) {
  check(!(d.active && d.result));
  const a = d.active ?? d.result?.lastSpin;
  if (a) {
    check(
      id(a.id) &&
        Number.isFinite(a.started) &&
        positive(a.count) &&
        Array.isArray(a.order) &&
        a.count <= a.order.length,
    );
    const ids = new Set();
    for (const p of a.order) {
      check(
        id(p.id) && !ids.has(p.id) && id(p.name) && Number.isInteger(p.look),
      );
      ids.add(p.id);
    }
    if (a.game === "wheel") validateSpin(a);
    else
      check(
        a.game === "race" &&
          positive(a.duration) &&
          (a.paused === null || Number.isFinite(a.paused)),
      );
    if (d.active && !a.demo)
      check(
        a.number === d.history.length + 1 &&
          !d.history.some((r) => r.id === a.id),
      );
  }
  if (d.result) {
    const { record: r, shown, revealAt } = d.result;
    check(
      object(r) &&
        id(r.id) &&
        ["race", "wheel"].includes(r.game) &&
        positive(r.count) &&
        positive(shown) &&
        shown <= r.count &&
        Number.isFinite(revealAt) &&
        Array.isArray(r.winners) &&
        r.winners.length === r.count &&
        r.winners.every((w, i) => id(w.name) && w.place === i + 1),
    );
    if (a) check(a.game === "wheel" && a.id === r.id && a.landed);
  }
}
export function readLocal(raw) {
  if (raw === undefined) return initial();
  check(object(raw));
  if (raw.version === 3) {
    // Validate persisted metadata without converting an in-flight wheel to
    // a legacy race or discarding its start time and selected positions.
    convert({ ...raw, active: null, result: null });
    validateDraw(raw);
    return raw;
  }
  // Legacy values must also satisfy the new schema before any write.
  return readLocal(convert(raw));
}
export function readBackup(raw) {
  check(
    object(raw) &&
      !raw.active &&
      !raw.result &&
      !Object.hasOwn(raw, "__proto__"),
  );
  const event = readLocal(convert(raw));
  return { ...event, audioFiles: raw.audioFiles };
}

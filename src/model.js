import { SPIN_MS, REVEAL_MS, wheelEntries } from "./spin.js";
export const games = { race: "Duck Race", wheel: "Wheel of Names" };
export const uid = () => crypto.randomUUID();
export const defaults = {
  name: "KKC Christmas Party",
  theme: "Christmas Red",
  duration: 30,
  count: 1,
  exclude: true,
  sameGame: false,
  board: true,
  individual: false,
  quality: "High",
  size: "Medium",
  names: true,
  music: 35,
  sfx: 70,
  confetti: true,
  fullscreen: false,
  logo: "",
  background: "",
};
export const initial = () => ({
  version: 3,
  stage: "dashboard",
  wheel: { count: 1, auto: false, omit: [], music: true, sfx: true },
  people: [],
  history: [],
  voids: {},
  settings: { ...defaults },
  config: {
    title: "",
    omit: [],
    music: true,
    sfx: true,
  },
  active: null,
  result: null,
  mute: false,
  sounds: {},
});
export const whole = (n) => Number.isSafeInteger(Number(n)) && Number(n) > 0;
export const nameKey = (value) =>
  value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
export function cleanName(value) {
  if (
    typeof value !== "string" ||
    /[\u0000-\u0008\u000a-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)
  )
    throw Error("Remove control characters from participant names.");
  const name = value.normalize("NFC").replace(/\t/g, " ").trim();
  if (!/[^\s\p{Cf}]/u.test(name) || name.length > 256)
    throw Error(
      "Each participant needs a visible name of up to 256 characters.",
    );
  return name;
}
export function duplicateNames(people, names, editing) {
  const seen = new Set(
    people.filter((p) => p.id !== editing).map((p) => nameKey(p.name)),
  );
  return names.filter((name) => {
    const key = nameKey(name),
      dupe = seen.has(key);
    seen.add(key);
    return dupe;
  });
}
export function shuffle(items, random = crypto) {
  const a = items.slice(),
    buf = new Uint32Array(1);
  for (let n = a.length; n > 1; n--) {
    const limit = 2 ** 32 - (2 ** 32 % n);
    do {
      random.getRandomValues(buf);
    } while (buf[0] >= limit);
    const i = buf[0] % n;
    [a[n - 1], a[i]] = [a[i], a[n - 1]];
  }
  return a;
}
export const person = (name) => ({
  id: uid(),
  name,
  enabled: true,
  wins: [],
  look: crypto.getRandomValues(new Uint32Array(1))[0],
});
export function register(db, names) {
  // Prevent visually identical scarf, body and hat combinations.
  const appearance = ({ look }) =>
    [
      look % 360,
      look % 4 === 0 ? "gold" : (look >>> 10) % 360,
      look >>> 24,
    ].join("-");
  const taken = new Set(db.people.map(appearance));
  for (const name of names.map(cleanName)) {
    let p = person(name);
    while (taken.has(appearance(p))) p = person(name);
    taken.add(appearance(p));
    db.people.push(p);
  }
}
export function eligibility(db, game = "race") {
  const { exclude, sameGame } = db.settings;
  return (p) => {
    if (!p.enabled) return "Excluded";
    if (
      exclude &&
      p.wins.some(
        (n) =>
          n > (p.restoredThrough ?? 0) &&
          !db.voids[n] &&
          (!sameGame || db.history[db.history.length - n]?.game === game),
      )
    )
      return "Winner";
    return "Eligible";
  };
}
export const raceLabel = (r) =>
  r.demo
    ? r.game === "wheel"
      ? "Demo Spin"
      : "Demo Race"
    : "Draw " +
      r.number +
      " · " +
      games[r.game] +
      (r.title ? " · " + r.title : "");
export function plan(db, game = "race") {
  const c = { ...db.settings, ...(game === "wheel" ? db.wheel : db.config) };
  const count = Number(c.count),
    duration = Number(c.duration);
  const status = eligibility(db, game);
  const eligible = db.people.filter((p) => status(p) === "Eligible");
  if (game === "wheel" && c.displayOrder) {
    // Sort only this view. New participants follow the saved slots.
    const slots = new Map(c.displayOrder.map((id, i) => [id, i]));
    const slot = (p) => slots.get(p.id) ?? slots.size;
    eligible.sort((a, b) => slot(a) - slot(b));
  }
  const omitted = new Set(c.omit);
  const entrants = eligible.filter((p) => !omitted.has(p.id));
  let error = "";
  if (!db.people.length) error = "Add participants to start a draw.";
  else if (!entrants.length)
    error = "Select at least one eligible participant.";
  else if (
    game === "race" &&
    (!whole(duration) || !Number.isSafeInteger(duration * 1000))
  )
    error = "Enter a positive whole number of seconds.";
  else if (!whole(count) || count > entrants.length)
    error = "Choose between 1 and " + entrants.length + " winners.";
  return { c, count, duration, eligible, entrants, error };
}
export function canShuffleWheel(db, selected) {
  const a = db.active;
  if (a)
    return (
      a.game === "wheel" &&
      a.landed &&
      a.dismissed &&
      a.index + 1 < a.count &&
      a.order.length - a.index - 1 >= 2
    );
  if (db.result && (db.result.record.game !== "wheel" || db.result.lastSpin))
    return false;
  return (selected ?? plan(db, "wheel").entrants.length) >= 2;
}
function shuffledSlots(entrants) {
  // Skip the unchanged permutation so even a two-person wheel visibly moves.
  let mixed;
  do {
    mixed = shuffle(entrants);
  } while (mixed.every((p, i) => p === entrants[i]));
  return mixed.map((p) => p.id);
}
export function shuffleWheel(db) {
  // Recheck inside the transaction in case automatic mode has already advanced.
  if (!canShuffleWheel(db)) return false;
  if (db.active) {
    const a = db.active;
    a.displayOrder = shuffledSlots(wheelEntries(a, a.index + 1));
    // Retire the announced winner from this draw, just as the next spin does.
    // This does not omit them from future draws.
    a.removed = true;
    return true;
  }
  const { eligible, entrants, c } = plan(db, "wheel");
  const mixed = shuffledSlots(entrants);
  const omitted = new Set(c.omit);
  let slot = 0;
  db.wheel.displayOrder = eligible.map((p) =>
    omitted.has(p.id) ? p.id : mixed[slot++],
  );
  return true;
}
// A cosmetic offset in slot units, independent of the shuffled draw. Even
// the most extreme stop leaves 24% of a slot between the pointer and an edge.
const stopOffset = () =>
  (crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 - 0.5) * 0.52;
export function start(db, demo = false, now = Date.now(), game = "race") {
  if (db.active || db.result) throw Error("A draw is already open.");
  const wheel = game === "wheel";
  let { c, count, duration, entrants, error } = plan(db, game);
  if (error && !demo) throw Error(error);
  if (demo) {
    entrants = [
      "Holly",
      "Noel",
      "Jingle",
      "Frosty",
      "Cocoa",
      "Cookie",
      "Snowy",
      "Joy",
    ].map(person);
    count = 3;
    duration = 15;
  }
  const counts = new Map();
  for (const p of entrants) {
    const name = nameKey(p.name);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const racers = (wheel ? entrants : shuffle(entrants)).map(
    ({ id, name, look }, index) => ({
      id,
      name,
      look,
      ...(wheel ? { lane: index } : { startIndex: index }),
      duplicate: counts.get(nameKey(name)) > 1,
    }),
  );
  db.active = {
    id: uid(),
    number: demo ? 0 : db.history.length + 1,
    title: demo || wheel ? "" : c.title.trim(),
    demo,
    game,
    count,
    ...(wheel
      ? { index: 0, landed: false, auto: c.auto, offset: stopOffset() }
      : { duration, paused: null, board: c.board, individual: c.individual }),
    order: shuffle(racers),
    started: now,
    music: c.music,
    sfx: c.sfx,
  };
}
export const elapsed = (race, now = Date.now()) =>
  ((race.paused ?? now) - race.started) / 1000 - 3;
export function finish(db, id, now = Date.now()) {
  const a = db.active;
  if (
    !a ||
    a.game !== "race" ||
    a.id !== id ||
    a.paused !== null ||
    elapsed(a, now) < a.duration
  )
    return false;
  return complete(db, a, now);
}
// Only compare names on the current wheel, independently of displayed IDs.
export function matchingEntries(a) {
  const key = (p) => nameKey(p.name);
  const name = key(a.order[a.index]);
  return a.order.slice(a.index).filter((p) => key(p) === name);
}
export function dismissSpin(db, expected, action = "close", now = Date.now()) {
  const a = db.active ?? db.result?.lastSpin;
  if (
    a?.game !== "wheel" ||
    a.id !== expected.id ||
    a.index !== expected.index ||
    !a.landed ||
    a.dismissed ||
    !["close", "remove", "all"].includes(action)
  )
    return false;
  if (action !== "close") {
    const removed = action === "all" ? matchingEntries(a) : [a.order[a.index]];
    const ids = new Set(removed.map((p) => p.id));
    if (!a.demo) db.wheel.omit = [...new Set([...db.wheel.omit, ...ids])];
    if (removed.length > 1) {
      // Preserve earlier winners and the locked relative order of every
      // remaining entry. History still reports the original field size.
      a.total ??= a.order.length;
      a.order = a.order.filter((p, i) => i <= a.index || !ids.has(p.id));
      a.count = Math.min(a.count, a.order.length);
    }
    a.removed = true;
  }
  if (a.index + 1 === a.count) {
    if (db.active) complete(db, a, now);
    if (a.count === 1) db.result = null;
    else delete db.result.lastSpin;
    return true;
  }
  a.dismissed = true;
  return true;
}
// Compare both phase and spin index inside the write transaction. Two open
// windows can observe a boundary but only one can advance that boundary.
export function advanceSpin(db, expected, manual = false, now = Date.now()) {
  const a = db.active;
  if (
    a?.game !== "wheel" ||
    a.id !== expected.id ||
    a.index !== expected.index ||
    a.landed !== expected.landed
  )
    return false;
  if (!a.landed) {
    if (manual || now < a.started + SPIN_MS) return false;
    a.landed = true;
    a.revealed = now;
    return true;
  }
  const final = a.index + 1 === a.count;
  if (manual ? final : (!final && !a.auto) || now < a.revealed + REVEAL_MS)
    return false;
  if (final) {
    complete(db, a, now);
    // Keep a single manual announcement available until the host acts.
    // This transient snapshot is never part of a history entry.
    if (a.count === 1 && !a.auto) db.result.lastSpin = a;
    return true;
  }
  a.index++;
  a.started = now;
  a.landed = false;
  a.offset = stopOffset();
  delete a.dismissed;
  delete a.removed;
  delete a.revealed;
  return true;
}
function complete(db, a, now) {
  const { id, game } = a;
  const wheel = game === "wheel";
  const { order, count, number, title, duration, demo, music, sfx } = a;
  const placed = order.slice(0, count);
  const record = {
    id,
    game,
    number,
    title,
    demo,
    music,
    sfx,
    // History uses the game clock. Reveal effects start at the actual commit,
    // including after a delayed frame or reopening a completed draw.
    date: a.started + (wheel ? SPIN_MS : 3000 + a.duration * 1000),
    total: wheel ? (a.total ?? order.length) : order.length,
    ...(wheel ? {} : { duration }),
    count,
    winners: placed.map(({ name, look, duplicate, id }, i) => ({
      name,
      look,
      place: i + 1,
      ...(wheel && duplicate ? { shortId: id.slice(0, 6) } : {}),
    })),
  };
  if (!demo) {
    const ids = new Set(placed.map((p) => p.id));
    for (const p of db.people) if (ids.has(p.id)) p.wins.push(number);
    db.history.unshift(historyEntry(record, number));
    if (!wheel) {
      db.config.omit = [];
      db.config.title = "";
    }
  }
  db.result = {
    record,
    shown: a.individual ? 1 : count,
    revealAt: wheel ? now : now + 2400,
    previous: 0,
  };
  db.active = null;
  return true;
}
// Keep presentation-only data out of long-term history.
export function historyEntry(r, number) {
  return {
    ...(r.id ? { id: r.id } : {}),
    number,
    ...(r.title ? { title: r.title } : {}),
    date: r.date,
    total: r.total,
    game: r.game,
    ...(r.game === "race" ? { duration: r.duration } : {}),
    count: r.count,
    winners: r.winners.map(({ name, place }) => ({ name, place })),
  };
}
export function voidRace(db, number, reason) {
  if (
    !db.history.some((r) => r.number === number) ||
    db.voids[number] ||
    !reason.trim()
  )
    throw Error("A valid race and reason are required.");
  db.voids[number] = reason.trim();
}
export const place = (i) =>
  i +
  ([, "st", "nd", "rd"][i % 100 >= 11 && i % 100 <= 13 ? 0 : i % 10] || "th");
export const clock = (s) =>
  Math.floor(s / 60) + ":" + String(Math.ceil(s) % 60).padStart(2, "0");

import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  register,
  plan,
  shuffleWheel,
  start,
  finish,
  advanceSpin,
  dismissSpin,
  matchingEntries,
  voidRace,
} from "../src/model.js";
import { readBackup, readLocal } from "../src/migrate.js";
import {
  dial,
  pointer,
  progress,
  tickTimes,
  SPIN_MS,
  REVEAL_MS,
} from "../src/spin.js";
function event(count = 9) {
  const d = initial();
  register(
    d,
    Array.from({ length: count }, (_, i) => "Entry " + i),
  );
  return d;
}
test("Shuffle moves only selected wheel entries and preserves the shared roster", () => {
  const d = event(4);
  const [a, b, c, other] = d.people;
  other.enabled = false;
  d.wheel.omit = [b.id];
  const before = structuredClone(d);
  assert(shuffleWheel(d));
  assert.deepEqual(plan(d, "wheel").eligible, [c, b, a]);
  assert.deepEqual(plan(d).entrants, [a, b, c]);
  assert.deepEqual({ ...d, wheel: before.wheel }, before);
  assert.deepEqual(plan(readBackup(d), "wheel").entrants, [c, a]);
  d.wheel.omit.push(a.id);
  assert.equal(shuffleWheel(d), false);
  d.wheel.omit.pop();
  start(d, false, 0, "wheel");
  assert.deepEqual(
    dial(d.active).entries.map((p) => p.id),
    [c.id, a.id],
  );
  assert.equal(shuffleWheel(d), false);
});
test("Shuffle between spins only rearranges remaining slots, including after reload", () => {
  for (const auto of [false, true])
    for (const count of [1, 2, 3, 5, 10, 20, 37]) {
      const db = event(40);
      Object.assign(db.wheel, { count, auto });
      start(db, false, 0, "wheel");
      const order = structuredClone(db.active.order);
      for (let i = 0; i < count; i++) {
        const spin = db.active;
        const g = dial(spin);
        assert.equal(g.entries[pointer(g.turns, g.count)].id, order[i].id);
        assert(!shuffleWheel(db));
        const end = spin.started + SPIN_MS;
        assert(advanceSpin(db, spin, false, end));
        assert(!shuffleWheel(db));
        assert(dismissSpin(db, spin, i % 2 ? "remove" : "close", end + 100));
        if (i + 1 === count) break;
        const locked = structuredClone(db.active.order);
        const ids = () => dial(db.active).entries.map((p) => p.id);
        const remaining = order.slice(i + 1).map((p) => p.id);
        for (let j = 0; j < 2; j++) {
          const before = ids();
          assert(shuffleWheel(db));
          assert.notDeepEqual(ids(), before);
          assert.deepEqual(new Set(ids()), new Set(remaining));
          assert.deepEqual(db.active.order, locked);
          assert.deepEqual(
            dial(readLocal(structuredClone(db)).active),
            dial(db.active),
          );
        }
        const preview = ids();
        assert(advanceSpin(db, spin, !auto, end + REVEAL_MS));
        assert.deepEqual(ids(), preview);
      }
      assert.equal(db.history.length, 1);
      assert.deepEqual(
        db.history[0].winners.map((p) => p.name),
        order.slice(0, count).map((p) => p.name),
      );
      const result = structuredClone(db.result);
      assert(shuffleWheel(db));
      assert.deepEqual(db.result, result);
    }
});
test("Wheel centers the locked entrant in every slot, from 1 through 500 participants", () => {
  const all = event(500).people.map((p, lane) => ({ ...p, lane }));
  for (let n = 1; n <= 500; n++) {
    const order = all.slice(0, n);
    for (let i = 0; i < n; i++) {
      const g = dial({ index: 0, order });
      assert.equal(
        g.entries[pointer(g.turns * progress(8000), n)].id,
        order[0].id,
      );
      assert(Math.abs(Math.sin(Math.PI * (g.turns * n))) < 1e-9);
      order.push(order.shift());
    }
  }
});
test("Spin has one smooth push, a continuous coast and a stationary endpoint", () => {
  const speed = (t) => progress(t + 1) - progress(t);
  assert.equal(SPIN_MS, 8000);
  assert.equal(progress(-1), 0);
  assert.equal(progress(8010), 1);
  let peak = 0;
  for (let ms = 1; ms < SPIN_MS; ms++) {
    assert(speed(ms) > 0);
    if (speed(ms) > speed(ms - 1)) {
      assert.equal(peak, ms - 1);
      peak = ms;
    }
  }
  assert(peak > 300 && peak < 850);
  assert(speed(0) < 1e-7 && speed(SPIN_MS - 1) < 1e-8);
  assert.equal(speed(SPIN_MS), 0);
  // A typical 6.5-turn spin glides through a short arc in its last second,
  // and covers less than a tenth of a degree in the final 100 ms.
  const degreesLeft = (ms) => 6.5 * 360 * (1 - progress(SPIN_MS - ms));
  assert(degreesLeft(1000) > 8 && degreesLeft(1000) < 12);
  assert(degreesLeft(500) > 1 && degreesLeft(500) < 2.5);
  assert(degreesLeft(100) < 0.1);
  for (const count of [1, 8, 20, 500]) {
    const turns = 6 + 1 / count,
      ticks = tickTimes({ count, turns });
    assert(ticks.length > 0 && ticks.length < 210);
    for (const [i, t] of ticks.entries()) {
      if (i) assert(t - ticks[i - 1] > 38.9);
      const x = progress(t) * count * turns;
      assert(Math.abs((x % 1) - 0.5) < 0.004);
    }
  }
});
test("Wheel clicks track real crossings and slow down with the same angular spacing", () => {
  for (const n of [5, 10, 25, 50, 100, 200, 500]) {
    const db = event(n);
    start(db, false, 0, "wheel");
    const a = db.active;
    assert(Math.abs(a.offset) <= 0.26);
    for (const offset of [-0.26, a.offset, 0.26]) {
      const g = dial({ ...a, offset });
      const edges = tickTimes(g, 0);
      const sounds = tickTimes(g);
      assert.equal(g.entries[pointer(g.turns, n)].id, a.order[0].id);
      assert.equal(edges.length, Math.round(g.turns * n));
      assert(
        sounds.every(
          (t, i) => edges.includes(t) && (!i || t - sounds[i - 1] >= 39.99),
        ),
      );
      assert.equal(sounds.at(-1), edges.at(-1));
      const gaps = sounds.slice(1).map((t, i) => t - sounds[i]);
      for (let i = 1; i < gaps.length; i++) {
        if (sounds[i - 1] >= 850) assert(gaps[i] > gaps[i - 1]);
      }
      for (const t of edges) {
        assert.notEqual(
          pointer(progress(t - 0.001) * g.turns, n),
          pointer(progress(t + 0.001) * g.turns, n),
        );
      }
      assert.deepEqual(g, dial(structuredClone({ ...a, offset })));
    }
  }
  let last = 0;
  for (let t = 0; t <= SPIN_MS; t++) {
    assert(progress(t) >= last);
    last = progress(t);
  }
});
test("Removing the announced winner closes the gap once without redrawing or changing the roster", () => {
  const d = event(10);
  d.wheel.count = 3;
  d.settings.exclude = false;
  start(d, false, 0, "wheel");
  const spin = structuredClone(d.active);
  assert(!dismissSpin(d, spin, "remove"));
  advanceSpin(d, spin, false, 8000);
  const reveal = structuredClone(d.active);
  assert(dismissSpin(d, reveal, "remove"));
  assert(!dismissSpin(d, reveal, "remove"));
  const remaining = dial(d.active).entries;
  assert.equal(remaining.length, 9);
  assert(!remaining.some((p) => p.id === spin.order[0].id));
  assert(advanceSpin(d, d.active, true, 9100));
  assert.deepEqual(remaining, dial(d.active).entries);
  assert(!dismissSpin(d, reveal, "remove"));
  assert.deepEqual(d.active.order, spin.order);
  assert.equal(d.people.length, 10);
});
test("A single manual winner survives refresh, removal and a new draw without double recording", () => {
  const d = event(5);
  start(d, false, 0, "wheel");
  advanceSpin(d, d.active, false, 8000);
  const first = structuredClone(d.active);
  advanceSpin(d, first, false, 11000);
  assert.equal(d.history.length, 1);
  assert.equal(readLocal(d).result.lastSpin.id, first.id);
  assert(dismissSpin(d, first, "remove"));
  assert.equal(d.result, null);
  assert.equal(plan(d, "wheel").entrants.length, 4);
  start(d, false, 15000, "wheel");
  assert(!dismissSpin(d, first, "remove", 15001));
  assert.equal(d.history.length, 1);
  assert.equal(d.active.order.length, 4);
  assert(!d.active.order.some((p) => p.id === first.order[0].id));
  assert.equal(plan(d).eligible.length, 4);
});
test("Remove all matches only active wheel entries and leaves the locked order and shared records intact", () => {
  const db = event(6);
  db.settings.exclude = false;
  db.wheel.count = 3;
  start(db, false, 0, "wheel");
  const a = db.active;
  a.order[0].name = "Maria Cruz";
  a.order[2].name = " MARIA  cruz ";
  a.order[4].name = "maria CRUZ";
  const before = structuredClone(db.people);
  const order = structuredClone(a.order);
  assert.equal(matchingEntries(a).length, 3);
  advanceSpin(db, a, false, 8000);
  assert(dismissSpin(db, a, "all"));
  assert.deepEqual(db.people, before);
  assert.equal(plan(db).entrants.length, 6);
  assert.equal(plan(db, "wheel").entrants.length, 3);
  assert.deepEqual(a.order, [order[0], order[1], order[3], order[5]]);
  assert.equal(dial(a).count, 3);
  for (const t of [9000, 18000]) {
    assert(advanceSpin(db, a, true, t));
    assert(advanceSpin(db, a, false, t + 8000));
  }
  assert(dismissSpin(db, a, "close", 27000));
  assert.equal(db.history[0].total, 6);
  assert.equal(db.history[0].count, 3);
  assert.equal(db.people.length, 6);
  assert.equal(plan(db, "wheel").entrants.length, 3);
});
test("All identical entries can be removed without a stalled or empty spin", () => {
  const db = event(4);
  db.people.forEach((p) => (p.name = "Alex"));
  db.wheel.count = 4;
  start(db, false, 0, "wheel");
  advanceSpin(db, db.active, false, 8000);
  assert(dismissSpin(db, db.active, "all", 8100));
  assert.equal(db.active, null);
  assert.equal(db.result, null);
  assert.equal(db.history[0].count, 1);
  assert.equal(db.history[0].total, 4);
  assert.equal(plan(db, "wheel").entrants.length, 0);
});
function run(d, demo = false) {
  start(d, demo, 200, "wheel");
  const copy = structuredClone(d.active);
  assert.throws(() => start(d));
  assert(!finish(d, d.active.id, 100000));
  for (let i = 0; i < copy.count; i++) {
    const a = structuredClone(d.active);
    const g = dial(a);
    assert.equal(g.count, a.order.length - i);
    assert.equal(g.entries[pointer(g.turns, g.count)].id, copy.order[i].id);
    assert.equal(advanceSpin(d, a, false, a.started + 7999), false);
    assert(advanceSpin(d, a, false, a.started + SPIN_MS));
    assert(!advanceSpin(d, a, false, a.started + SPIN_MS));
    const reveal = structuredClone(readLocal(d).active);
    assert.equal(reveal.landed, true);
    const manual = i + 1 < copy.count && !a.auto;
    const next = reveal.revealed + REVEAL_MS;
    assert(!advanceSpin(d, reveal, false, manual ? next + 120000 : next - 1));
    assert(advanceSpin(d, reveal, manual, next));
    assert(!advanceSpin(d, reveal, manual, next));
  }
  assert.equal(d.active, null);
  assert.deepEqual(
    d.result.record.winners.map((w) => w.name),
    copy.order.slice(0, copy.count).map((p) => p.name),
  );
  d.result = null;
}
test("Manual and automatic wheel sessions lock every winner once through reloads", () => {
  for (const auto of [true, false])
    for (const count of [1, 4, 9]) {
      const d = event();
      Object.assign(d.wheel, { count, auto });
      run(d);
      assert.equal(d.history.length, 1);
      assert.equal(
        new Set(d.history[0].winners.map((w) => w.name)).size,
        count,
      );
      assert.equal(plan(d, "wheel").eligible.length, 9 - count);
      assert.equal(plan(d).eligible.length, 9 - count);
      assert(!("duration" in d.history[0]));
      assert.deepEqual(readBackup(d), { ...d, audioFiles: undefined });
    }
});
test("Eligibility and voids work in both directions, including older Duck Race events", () => {
  const d = event(2);
  d.config.duration = 2;
  start(d, false, 0);
  finish(d, d.active.id, 5000);
  d.result = null;
  d.version = 2;
  delete d.settings.sameGame;
  delete d.history[0].game;
  delete d.wheel;
  const db = readLocal(d);
  assert.equal(db.history[0].game, "race");
  assert.equal(plan(db, "wheel").eligible.length, 1);
  db.wheel.count = 2;
  assert.throws(() => start(db, false, 1, "wheel"), /between/);
  db.settings.sameGame = true;
  assert.equal(plan(db, "wheel").eligible.length, 2);
  run(db);
  assert.equal(plan(db, "race").eligible.length, 1);
  assert.equal(plan(db, "wheel").eligible.length, 0);
  db.settings.exclude = false;
  assert.equal(plan(db, "wheel").eligible.length, 2);
  db.settings.exclude = true;
  db.settings.sameGame = false;
  voidRace(db, 2, "Rehearsal");
  assert.equal(plan(db, "wheel").eligible.length, 1);
  db.people.find((p) => p.wins.includes(1)).restoredThrough = 2;
  assert.equal(plan(db).eligible.length, 2);
  assert.equal(plan(db, "wheel").eligible.length, 2);
});
test("Demo spins leave settings, drafts, history and eligibility alone", () => {
  const d = event();
  d.config.title = "Save this";
  const before = structuredClone(d);
  run(d, true);
  assert.deepEqual(d, before);
});

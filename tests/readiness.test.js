import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  register,
  duplicateNames,
  plan,
  start,
  finish,
  advanceSpin,
  dismissSpin,
  voidRace,
} from "../src/model.js";
import { readLocal, readBackup } from "../src/migrate.js";
import { crossing, position, FINISH } from "../src/motion.js";
import { SPIN_MS, REVEAL_MS, dial, pointer } from "../src/spin.js";

function roster(n) {
  const db = initial();
  register(
    db,
    Array.from({ length: n }, (_, i) => "Participant " + i),
  );
  return db;
}
for (const n of [1, 5, 10, 25, 50, 100, 200, 500])
  test("Both draws lock and recover at " + n + " entries", () => {
    let db = roster(n);
    for (const count of new Set([1, Math.min(5, n), n])) {
      for (const game of ["race", "wheel"]) {
        db.config.duration = 5;
        db.config.count = db.wheel.count = count;
        db.wheel.auto = count > 5;
        start(db, false, 1000, game);
        const { order, id } = db.active;
        assert.equal(new Set(order.map((p) => p.id)).size, n);
        db = readLocal(structuredClone(db));
        if (game === "race") {
          for (let i = 0; i < n; i++) {
            const t = crossing(db.active, i);
            assert(position(db.active, order[i], i, 4) < FINISH);
            if (i < count)
              assert(t <= 5 && position(db.active, order[i], i, t) >= FINISH);
          }
          assert(finish(db, id, 15000));
          assert.equal(db.history[0].date, 9000);
          assert.equal(db.result.revealAt, 17400);
          assert(!finish(db, id, 15001));
        } else {
          for (let i = 0; i < count; i++) {
            const a = db.active,
              g = dial(a),
              stop = a.started + SPIN_MS;
            assert.equal(g.entries[pointer(g.turns, g.count)].id, order[i].id);
            const stale = { ...a };
            assert(advanceSpin(db, a, false, stop));
            assert(!advanceSpin(db, stale, false, stop));
            assert(dismissSpin(db, a, "close", stop + 1));
            if (i < count - 1)
              assert(advanceSpin(db, a, !a.auto, stop + REVEAL_MS));
          }
        }
        assert.equal(db.history[0].id, id);
        assert.deepEqual(
          db.history[0].winners.map((w) => w.name),
          order.slice(0, count).map((p) => p.name),
        );
        db.result = null;
        assert.equal(plan(db, "race").entrants.length, n - count);
        assert.equal(plan(db, "wheel").entrants.length, n - count);
        voidRace(db, db.history.length, "Rehearsal");
        assert.equal(plan(db).entrants.length, n);
      }
    }
  });
test("Corrupt snapshots, duplicate IDs, invalid wins and input do not become usable draws", () => {
  const db = roster(3);
  assert.throws(() => register(db, ["new", "\u200b"]));
  assert.throws(() => register(db, ["invalid\0"]));
  assert.equal(db.people.length, 3);
  assert.deepEqual(duplicateNames([], ["Jos\u00e9 L.", "JOSE\u0301   L."]), [
    "JOSE\u0301   L.",
  ]);
  start(db, false, 0, "wheel");
  const bad = structuredClone(db);
  bad.active.index = 3;
  assert.throws(() => readLocal(bad));
  bad.active.index = 0;
  bad.active.order[0] = bad.active.order[1];
  assert.throws(() => readLocal(bad));
  const a = db.active;
  advanceSpin(db, a, false, 8000);
  dismissSpin(db, a);
  const copy = structuredClone(db);
  copy.people.find((p) => p.wins.length).wins.push(1);
  assert.throws(() => readBackup(copy));
  const second = structuredClone(db.history[0]);
  second.number = 2;
  db.history.unshift(second);
  assert.throws(() => readBackup(db));
  assert.throws(() =>
    readLocal({ ...roster(1), sounds: { chime: { id: "bad" } } }),
  );
});
test("1,000 consecutive alternating draws preserve unique IDs and counts after backup", () => {
  const d = roster(25);
  d.settings.exclude = false;
  for (let i = 0; i < 1000; i++) {
    const now = 1_000_000 + i * 60000;
    start(d, false, now, i % 2 ? "race" : "wheel");
    const a = d.active;
    if (i % 2) assert(finish(d, a.id, now + 33000));
    else {
      assert(advanceSpin(d, a, false, now + 8000));
      assert(dismissSpin(d, a));
    }
    d.result = null;
  }
  const saved = readBackup(JSON.parse(JSON.stringify(d)));
  assert.equal(new Set(saved.history.map((r) => r.id)).size, 1000);
  assert.equal(
    saved.people.reduce((n, p) => n + p.wins.length, 0),
    1000,
  );
  assert.equal(saved.history[0].number, 1000);
});

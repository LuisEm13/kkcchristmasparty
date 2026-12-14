import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  person,
  start,
  plan,
  finish,
  voidRace,
  shuffle,
  elapsed,
} from "../src/model.js";
import { position, crossing } from "../src/motion.js";
function setup(count = 1, total = 25) {
  const db = initial();
  db.people = Array.from({ length: total }, (_, i) => person("Racer " + i));
  Object.assign(db.config, { count, duration: 15 });
  return db;
}
function draw(d) {
  start(d, false, 100);
  const id = d.active.id;
  assert.equal(finish(d, id, 15000), false);
  assert(finish(d, id, 18100));
  assert.equal(finish(d, id, 20000), false);
  d.result = null;
  return d.history[0];
}
test("rejection sampling and no mutation", () => {
  const values = [4294967295, 1, 0];
  const initial = [1, 2, 3];
  assert.deepEqual(
    shuffle(initial, {
      getRandomValues(a) {
        a[0] = values.shift();
      },
    }),
    [3, 1, 2],
  );
  assert.deepEqual(initial, [1, 2, 3]);
  assert.equal(values.length, 0);
});
test("single winner, multiple winner, no artificial cap, no repeat", () => {
  for (const n of [1, 3, 10, 20, 500]) {
    const d = setup(n, 500),
      r = draw(d);
    assert.equal(new Set(r.winners.map((w) => w.name)).size, n);
    assert.equal(d.history.length, 1);
    assert.equal(plan(d).entrants.length, 500 - n);
  }
});
test("Only the field, winner count and duration are required", () => {
  const d = initial();
  assert.throws(() => start(d), /Add participants/);
  d.people.push(person("Alex"));
  d.config.omit.push(d.people[0].id);
  assert.throws(() => start(d), /eligible/);
  d.config.omit = [];
  d.config.count = 2;
  assert.throws(() => start(d), /between/);
  d.config.count = 1;
  d.config.duration = 0.5;
  assert.throws(() => start(d), /seconds/);
  d.config.duration = 15;
  const record = draw(d);
  assert.ok(record.id);
  assert.deepEqual(record, {
    id: record.id,
    number: 1,
    date: 18100,
    total: 1,
    count: 1,
    duration: 15,
    game: "race",
    winners: [{ name: "Alex", place: 1 }],
  });
});
test("Exclusions, voids, repeat winners and manual restoration", () => {
  const d = setup(1, 1);
  d.config.title = "  Finals  ";
  const r = draw(d);
  assert.equal(r.title, "Finals");
  assert.equal(plan(d).eligible.length, 0);
  d.settings.exclude = false;
  assert.equal(draw(d).number, 2);
  d.settings.exclude = true;
  voidRace(d, 1, "Rehearsal");
  assert.throws(() => voidRace(d, 1, "again"));
  assert.equal(plan(d).eligible.length, 0);
  d.people[0].restoredThrough = d.history.length;
  assert.equal(plan(d).eligible.length, 1);
  assert.equal(draw(d).number, 3);
  assert.equal(plan(d).eligible.length, 0);
  voidRace(d, 3, "Mistake");
  assert.equal(plan(d).eligible.length, 1);
  d.people[0].enabled = false;
  assert.equal(plan(d).eligible.length, 0);
});
test("demo changes no history or roster", () => {
  const db = setup(),
    before = structuredClone(db);
  start(db, true, 0);
  finish(db, db.active.id, 19000);
  db.result = null;
  assert.deepEqual(db, before);
});
test("500 duck trajectories stay on track and cross exactly in locked sequence", () => {
  const d = setup(100, 500);
  start(d, false, 0);
  const r = structuredClone(d.active);
  assert.equal(elapsed(r, 4000), 1);
  r.paused = 4000;
  assert.equal(elapsed(r, 15000), 1);
  for (let i = 0; i < 500; i++) {
    const end = crossing(r, i);
    if (i < r.count) {
      if (i) assert(end > crossing(r, i - 1));
      assert.equal(position(r, r.order[i], i, end), 0.9);
    }
    for (let frame = 0; frame <= 900; frame++) {
      const t = frame / 60,
        x = position(r, r.order[i], i, t);
      assert(x >= 0.105);
      assert.equal(x >= 0.9, t >= end);
    }
  }
});

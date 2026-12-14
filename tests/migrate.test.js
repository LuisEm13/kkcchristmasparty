import test from "node:test";
import assert from "node:assert/strict";
import { finish, plan } from "../src/model.js";
import { readBackup, readLocal } from "../src/migrate.js";
import { oldEvent, pausedEvent } from "./legacy.js";
test("Old backups retain duplicate names, restorations, voids, settings and audio", () => {
  const raw = oldEvent();
  raw.sounds = { tick: { muted: true } };
  raw.audioFiles = { tick: "recording" };
  const d = readBackup(raw);
  assert.equal(d.version, 3);
  assert.equal(d.settings.name, raw.settings.name);
  assert.equal(d.settings.music, 17);
  assert.equal(d.settings.individual, true);
  assert.equal(d.settings.board, false);
  assert.deepEqual(d.audioFiles, raw.audioFiles);
  assert.deepEqual(d.sounds, raw.sounds);
  assert.deepEqual(
    d.history.map((r) => r.number),
    [3, 2, 1],
  );
  assert.deepEqual(d.history[2], {
    id: raw.history[2].id,
    number: 1,
    date: 1000,
    count: 1,
    duration: 30,
    game: "race",
    total: 3,
    winners: [{ name: "Holly", place: 1 }],
  });
  assert.equal(d.voids[2], "Rehearsal");
  assert.deepEqual(
    plan(d).entrants.map((p) => p.id),
    raw.people.slice(1).map((p) => p.id),
  );
  assert.doesNotMatch(
    JSON.stringify(d),
    /prize|claimed|mode|picks|rule|Hamper/i,
  );
  assert.deepEqual(readBackup(d), d);
  delete raw.prizes;
  raw.settings.rule = 1;
  assert.equal(plan(readBackup(raw)).entrants.length, 3);
});
test("Paused legacy races keep the same order and complete only once", () => {
  const raw = pausedEvent();
  assert.throws(() => readBackup(raw));
  const d = readLocal(raw);
  assert.deepEqual(d.active.order, raw.active.order);
  assert.equal(d.active.paused, 7700);
  assert.equal(finish(d, "locked", 9000), false);
  d.active.paused = null;
  assert(finish(d, "locked", 9000));
  assert(!finish(d, "locked", 9000));
  assert.deepEqual(d.history[0].winners, [{ name: "Holly", place: 1 }]);
  assert.equal(d.history[0].number, 4);
  assert.equal(d.result.record.winners[0].look, d.people[2].look);
  assert.doesNotMatch(JSON.stringify(d), /prize|award|Hamper/i);
});
test("An open reveal retains the duck and reveal progress", () => {
  const raw = oldEvent();
  raw.result = { record: raw.history[0], shown: 1, previous: 0, revealAt: 123 };
  const d = readLocal(raw);
  assert.equal(d.result.revealAt, 123);
  assert.equal(d.result.record.number, 3);
  assert.deepEqual(d.result.record.winners, [
    { place: 1, name: "Chris", look: d.people[0].look },
  ]);
  assert.doesNotMatch(JSON.stringify(d), /prize|claimed|Hamper/i);
});
test("Invalid migrations are rejected without rewriting original data", () => {
  const invalidSettings = oldEvent();
  invalidSettings.config.board = "true";
  assert.throws(() => readBackup(invalidSettings));
  assert.throws(() => readLocal(invalidSettings));
  const repeated = oldEvent();
  repeated.history[0].count = 2;
  repeated.history[0].winners.push({
    ...repeated.history[0].winners[0],
    place: 2,
  });
  assert.throws(() => readBackup(repeated));
  const raw = oldEvent();
  raw.history[0].winners = [];
  const before = structuredClone(raw);
  assert.throws(() => readLocal(raw));
  assert.deepEqual(raw, before);
  assert.throws(() => readLocal({ ...raw, version: 5 }));
});

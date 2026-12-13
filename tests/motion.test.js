import assert from "node:assert/strict";
import test from "node:test";
import {
  stages,
  swimmer,
  depthAt,
  crossing,
  phase,
  position,
  START,
  FINISH,
} from "../src/motion.js";
const field = Array.from({ length: 500 }, (_, lane) => ({
  lane,
  look: Math.imul(184619, lane + 3) >>> 0,
}));
const race = (duration, count, total = 500) => ({
  id: "2ece69ed-117b",
  duration,
  count,
  order: field.slice(0, total),
});
test("the flock starts compact, drifts across neighbouring ducks and stays together", () => {
  for (const total of [8, 16, 50, 500]) {
    const run = race(30, 3, total);
    const profiles = run.order.map((p, i) => {
      const current = swimmer(run, { startIndex: i, look: p.look });
      assert.deepEqual(current, swimmer(run, p)); // legacy paused race
      return current;
    });
    const start = phase(run, 0);
    const depths = profiles.map((p) => depthAt(p, start));
    const span = (values) => Math.max(...values) - Math.min(...values);
    assert(span(depths) > 0.5);
    const starts = run.order.map((p, i) => position(run, p, i, 0));
    assert(span(starts) > 0.07 && span(starts) < 0.15);
    assert(Math.max(...starts) < 0.26);
    let switched = false;
    for (let t = 0; t <= 29; t += 0.25) {
      const frame = phase(run, t);
      const ys = profiles.map((p) => depthAt(p, frame));
      assert(ys.every((y) => y > -0.04 && y < 1.04));
      const xs = run.order.map((p, i) =>
        position(run, p, i, t, frame, profiles[i]),
      );
      assert(span(xs) < 0.3);
      if (!switched)
        switched = ys.some((y, i) =>
          ys.some((other, j) => y > other && depths[i] < depths[j]),
        );
      assert.equal(depthAt(profiles[0], frame, true), depths[0]);
    }
    assert(switched);
  }
});
test("short races compress the suspense cues without exposing winners early", () => {
  for (const seconds of [1, 2, 3, 4, 5, 7, 9, 10, 30]) {
    const run = race(seconds, 3);
    const { build, close, zoom, sprint } = stages(seconds);
    assert(
      build <= seconds &&
        build <= 10 &&
        build > close &&
        close > zoom &&
        zoom > sprint &&
        sprint <= 1,
    );
    assert(crossing(run, 0) > seconds - sprint);
    const t = seconds - sprint;
    for (const p of field.slice(0, 12))
      assert.equal(position(run, p, 0, t), position(run, p, 10, t));
    const saved = JSON.parse(JSON.stringify(run));
    for (const t of [0, seconds / 3, seconds - sprint / 2, seconds]) {
      const p = run.order[0];
      assert.equal(
        position(run, p, 0, t),
        position(saved, saved.order[0], 0, t),
      );
      assert.deepEqual(phase(run, t), phase(saved, t));
    }
  }
});
test("every duration reserves the finish for the final second and every crossing is distinct", () => {
  for (const duration of [1, 2, 4, 6, 10, 15, 30, 45, 60, 90, 120, 180, 337]) {
    for (const count of [1, 2, 3, 5, 10, 20, 53, 100, 500]) {
      const r = race(duration, count);
      assert(crossing(r, 0) > duration - 1);
      assert(crossing(r, 0) < duration);
      assert(crossing(r, count - 1) <= duration);
      assert.equal(crossing(r, count), Infinity);
      for (const [i, p] of field.entries()) {
        const end = crossing(r, i);
        const start = position(r, p, i, -3);
        assert(Math.abs(start - START) < 0.074);
        assert.equal(start, position(r, p, i, 0));
        assert(position(r, p, i, duration - 1) < FINISH - 0.08);
        if (i < count) {
          if (i) assert(end > crossing(r, i - 1));
          assert(position(r, p, i, end - 0.00001) < FINISH);
          assert.equal(position(r, p, i, end), FINISH);
          assert(position(r, p, i, end + 0.00001) > FINISH);
          assert(position(r, p, i, duration) >= FINISH);
        } else {
          assert(position(r, p, i, duration) < FINISH);
          assert(position(r, p, i, duration + 0.85) < FINISH);
        }
      }
    }
  }
});
test("no locked rank influences pace before the last second, even with the same racer in first and last", () => {
  const r = race(30, 10);
  for (const p of field.slice(0, 30))
    for (let f = 0; f <= 290; f++) {
      const t = f / 10;
      assert.equal(position(r, p, 0, t), position(r, p, 499, t));
    }
});
test("pace varies by race, with repeated lead changes and a compact final stretch", () => {
  const r = race(60, 3, 12);
  let leader,
    passes = 0,
    finalPasses = 0,
    previous;
  for (let frame = 0; frame <= 3600; frame++) {
    const t = frame / 60;
    const positions = r.order.map((p, i) => position(r, p, i, t));
    const first = positions.indexOf(Math.max(...positions));
    if (first !== leader) {
      passes++;
      if (t >= 55 && t < 59) finalPasses++;
    }
    if (t >= 58 && t <= 59)
      assert(Math.max(...positions) - Math.min(...positions) < 0.11);
    if (previous)
      positions.forEach((x, i) => assert(Math.abs(x - previous[i]) < 0.012));
    leader = first;
    previous = positions;
  }
  assert(passes > 20);
  assert(finalPasses >= 3);
  assert.notEqual(
    position(r, field[0], 0, 16),
    position({ ...r, id: "531214be" }, field[0], 0, 16),
  );
});
test("suspense stages are bounded and independent of the rendering rate", () => {
  const r = race(30, 10);
  for (const [stage, seconds] of [
    ["build", 10],
    ["close", 5],
    ["zoom", 3],
  ]) {
    assert.equal(phase(r, 30 - seconds)[stage], 0);
    assert.equal(phase(r, 30 - seconds / 2)[stage], 0.5);
    assert.equal(phase(r, 30)[stage], 1);
  }
  for (const fps of [5, 12, 24, 30, 60, 120, 144]) {
    for (const count of [1, 3, 20, 500]) {
      const run = race(15, count);
      const seen = new Set();
      for (let i = 0; i <= fps; i++) {
        const t = 14 + i / fps;
        const sample = phase(run, t);
        field.forEach((p, rank) => {
          const x = position(run, p, rank, t, sample);
          if (x >= FINISH) seen.add(rank);
          assert.equal(x >= FINISH, t >= crossing(run, rank));
        });
      }
      assert.deepEqual(
        [...seen],
        Array.from({ length: count }, (_, i) => i),
      );
    }
  }
});

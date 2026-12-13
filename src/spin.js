export const SPIN_MS = 8000;
export const REVEAL_MS = 3000;

// A reshuffle only changes the display slots. The locked draw order remains
// the source of eligibility and of the target for each spin.
export function wheelEntries(a, index = a.index + Number(!!a.removed)) {
  const slots =
    a.displayOrder && new Map(a.displayOrder.map((id, i) => [id, i]));
  const slot = slots ? (p) => slots.get(p.id) ?? -1 : (p) => p.lane;
  const entries = a.order.slice(index).sort((x, y) => slot(x) - slot(y));
  // Keep the circular order when a winner leaves. A fresh shuffle already
  // starts at the pointer, so its previous winner has no assigned slot.
  if (index) {
    const previous = slot(a.order[index - 1]);
    const cut = entries.findIndex((p) => slot(p) > previous);
    if (cut > 0) entries.push(...entries.splice(0, cut));
  }
  return entries;
}
// Clockwise turns from the fixed three o'clock pointer.
export function dial(a) {
  const entries = wheelEntries(a);
  const count = entries.length;
  if (!count || a.removed) return { entries, count, turns: 0 };
  const target = entries.indexOf(a.order[a.index]);
  const turns = 6 + (((count - target) % count) + (a.offset ?? 0)) / count;
  return { entries, count, turns };
}

// One quick push followed by drag proportional to speed and light bearing
// friction. Most speed is lost early. Both speed and deceleration reach zero
// at rest, with no change of curve or correction near the target.
function speed(ms) {
  const t = ms / 1000,
    end = SPIN_MS / 1000;
  const push = (1 - Math.exp(-8 * t)) ** 2;
  const coast = Math.exp(-0.38 * t) - Math.exp(-0.38 * end);
  const settle = 1 - Math.exp((t - end) / 0.32);
  return push * coast * settle;
}
// Integrate once at millisecond resolution, independent of display refresh.
// Audio and both canvases sample the same normalized distance.
const travel = new Float64Array(SPIN_MS + 1);
let peakSpeed = 0,
  previousSpeed = 0;
for (let ms = 1; ms <= SPIN_MS; ms++) {
  const current = speed(ms);
  travel[ms] = travel[ms - 1] + (previousSpeed + current) / 2;
  peakSpeed = Math.max(peakSpeed, current);
  previousSpeed = current;
}
const peakRate = peakSpeed / travel[SPIN_MS];
export function progress(ms) {
  if (ms <= 0) return 0;
  if (ms >= SPIN_MS) return 1;
  const i = Math.floor(ms);
  return (travel[i] + (travel[i + 1] - travel[i]) * (ms - i)) / travel[SPIN_MS];
}
export function pointer(turns, count) {
  return (count - (Math.floor(turns * count + 0.5) % count)) % count;
}

// Invert the same curve for the audio clock. On dense wheels, sample every
// Nth edge back from the final crossing. A fixed angular spacing keeps ticks
// slowing with the wheel, even when playing every click would overlap.
export function tickTimes({ count, turns }, minGap = 40) {
  const times = [];
  const total = turns * count;
  const stride = Math.max(1, Math.ceil(total * peakRate * minGap));
  const edges = Math.ceil(total - 0.5);
  if (edges <= 0) return times;
  for (let edge = 0.5 + ((edges - 1) % stride); edge < total; edge += stride) {
    let lo = 0,
      hi = SPIN_MS;
    for (let j = 0; j < 24; j++) {
      const mid = (lo + hi) / 2;
      if (progress(mid) * total < edge) lo = mid;
      else hi = mid;
    }
    times.push(hi);
  }
  return times;
}

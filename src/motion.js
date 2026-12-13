// Elapsed seconds and fractions of the visible river. No movement is integrated
// frame by frame, so both windows can reconstruct the same flock at any instant.
export const START = 0.18,
  FINISH = 0.9;
const clamp = (x) => Math.min(1, Math.max(0, x));
function smooth(x) {
  const y = clamp(x);
  return y * y * (3 - 2 * y);
}
const mix = (a, b, f) => a + (b - a) * f;
export function stages(duration) {
  const build = Math.min(10, duration);
  return {
    build,
    close: build * 0.5,
    zoom: build * 0.3,
    sprint: Math.min(1, build * 0.2),
  };
}
export function crossing(r, i) {
  if (i < 0 || i >= r.count) return Infinity;
  const window = stages(r.duration).sprint;
  if (r.count === 1) return r.duration - 0.08 * window;
  const spread = window * Math.min(0.52, 0.235 * (r.count - 1));
  return r.duration - (spread * (r.count - 1 - i)) / (r.count - 1);
}
function sample(seed, index) {
  let h = seed ^ Math.imul(index + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
function pace(seed, x) {
  const j = Math.floor(x);
  return mix(sample(seed, j), sample(seed, j + 1), smooth(x - j));
}
// The independently shuffled start index only seeds the animation. Older
// saved races call this index "lane". It never assigns a strip of water.
export function swimmer(r, p) {
  const nonce = p.startIndex ?? p.lane ?? 0;
  const seed = parseInt(r.id?.slice(0, 8), 16) | 0;
  const key = seed ^ p.look ^ Math.imul(nonce + 1, 0x45d9f3b);
  const fraction = (nonce * 0.618033989 + (sample(seed, 9) + 1) / 2) % 1;
  return {
    key,
    depth: (fraction - 0.5) * 1.68 + 0.16 * sample(key, 6),
    initial: sample(key, 5),
    rhythm: sample(key, 7),
    offset: Math.PI * sample(key, 8),
  };
}
// Integral of the smooth speed increase over the last 'span' seconds.
function travel(left, span) {
  const x = clamp(1 - left / span);
  return span * x * x * x * (1 - 0.5 * x);
}
export function phase(r, time) {
  const t = Math.max(0, time),
    d = r.duration,
    left = Math.max(0, d - t);
  const spans = stages(d),
    window = spans.sprint;
  const build = smooth(1 - left / spans.build),
    close = smooth(1 - left / spans.close),
    zoom = smooth(1 - left / spans.zoom);
  const launch = smooth(t / Math.min(2.6, 0.42 * d));
  const chase = smooth(
    1 - Math.max(0, left - window) / Math.min(7, d - window),
  );
  const u = clamp(1 - left / window);
  const sprint = u * u * (2 - u);
  const crowded = clamp(((r.order?.length ?? 1) - 12) / 65);
  const center =
    START +
    0.15 * launch +
    0.15 * smooth(t / (d - window)) +
    0.245 * chase +
    0.095 * sprint;
  const spread =
    mix(0.112 + 0.025 * crowded, 0.05 + 0.018 * crowded, chase) *
    (1 - 0.62 * sprint);
  const tail = (0.024 + 0.082 * crowded) * chase * (1 - 0.52 * sprint);
  const followThrough = Math.max(0, t - d);
  const a = travel(left, spans.build) + followThrough,
    b = travel(left, spans.close) + followThrough,
    c = travel(left, spans.zoom) + followThrough;
  const speedTime = t + 0.24 * a + 0.68 * b + 0.23 * c;
  const camera = 0.27 * t + 0.055 * a + 0.085 * b + 0.12 * c;
  return {
    t,
    left,
    build,
    close,
    zoom,
    window,
    launch,
    chase,
    center,
    spread,
    tail,
    speedTime,
    camera,
  };
}
// Swimming depth is independent of the horizontal pace and the final draw.
// A slow meander lets neighbours swap depth, with a shorter ripple on top.
export function depthAt(profile, frame, reduced = false) {
  const { key, offset, depth, rhythm } = profile;
  const t = reduced ? 0 : frame.speedTime;
  const sweep = pace(key ^ 0x6ce77, t * 0.28 + offset);
  return (
    0.5 +
    0.44 * depth +
    0.054 * sweep +
    0.027 * Math.sin(t * (1.11 + rhythm * 0.23) + offset)
  );
}
export function position(
  r,
  p,
  i,
  time,
  frame = phase(r, time),
  profile = swimmer(r, p),
  end = crossing(r, i),
) {
  const { t, speedTime, center, spread, close, window, launch, tail } = frame;
  const { key, rhythm, offset, initial } = profile;
  const drift = pace(key, speedTime * 0.42 + offset);
  const surge = pace(key ^ 0x5a11e9, speedTime * 0.81 + offset);
  const kick = Math.sin(speedTime * (2.36 + rhythm * 0.49) + offset);
  const variation = mix(
    0.63 * drift + 0.26 * surge + 0.11 * kick,
    0.22 * drift + 0.29 * surge + 0.49 * kick,
    close,
  );
  // Bounded, overlapping pace waves pull a burst back into the pack. A
  // slowly shifting tail keeps the sprint from turning into a flat wall.
  const trailing = 0.5 - 0.5 * pace(key ^ 0x780d19, speedTime * 0.24 + offset);
  const pack =
    center +
    mix(0.073 * initial, spread * variation, launch) -
    tail * trailing * trailing;
  if (!Number.isFinite(end))
    return pack + 0.017 * (1 - Math.exp(-Math.max(0, t - r.duration) * 1.5));
  // Blend only in the closing sprint. Both curves are below the finish
  // beforehand. The continuation matches the tangent at the crossing.
  const velocity = 0.158 / window;
  if (t >= end) {
    const after = t - end;
    return (
      FINISH +
      0.158 * after +
      (velocity - 0.158) * window * (1 - Math.exp(-after / window))
    );
  }
  const burst = Math.min(0.61 * window, end - (r.duration - window));
  const remaining = end - t;
  if (remaining >= burst) return pack;
  return mix(
    pack,
    FINISH - velocity * remaining,
    smooth(1 - remaining / burst),
  );
}

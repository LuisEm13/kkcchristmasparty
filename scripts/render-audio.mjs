// Original performances, synthesis and effects. No sound fonts or sampled audio.
// The opening eight bars quote the traditional Jingle Bells chorus.
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const dir = new URL("../public/audio/", import.meta.url);
mkdirSync(dir, { recursive: true });
const rate = 32000,
  tau = Math.PI * 2,
  sin = Math.sin,
  exp = Math.exp;
const pitch = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 78143,
  samples;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const noise = () => random() * 2 - 1;
function mix(start, duration, tone) {
  const offset = Math.round(start * rate);
  for (let i = 0; i < duration * rate; i++) {
    const t = i / rate;
    samples[(offset + i) % samples.length] += tone(t, t / duration);
  }
}
function render(
  name,
  length,
  arrange,
  { room = 0.17, loop = false, level = 0.86 } = {},
) {
  samples = new Float32Array(Math.round(rate * length));
  arrange();
  // Diffuse early reflections with successively darker tails.
  const dry = samples.slice();
  for (const [delay, scale] of [
    [0.039, 0.62],
    [0.077, 0.49],
    [0.131, 0.36],
    [0.181, 0.28],
    [0.257, 0.18],
    [0.324, 0.13],
    [0.451, 0.09],
    [0.642, 0.045],
  ]) {
    const n = Math.round(delay * rate);
    let filtered = 0;
    for (let i = 0; i < dry.length; i++) {
      if (!loop && i + n >= samples.length) break;
      filtered += 0.47 * (dry[i] - filtered);
      samples[(i + n) % samples.length] += scale * room * filtered;
    }
  }
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    if (!loop) samples[i] *= Math.min(1, i / 48, (samples.length - i) / 1152);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  if (!Number.isFinite(peak) || !peak) throw Error(name);
  const data = Buffer.alloc(44 + 2 * samples.length);
  data.write("RIFF");
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(data.length - 44, 40);
  samples.forEach((s, i) =>
    data.writeInt16LE(
      Math.round(32760 * level * Math.tanh((1.45 * s) / peak)),
      44 + i * 2,
    ),
  );
  if (data.length > 195000) {
    execFileSync(
      process.env.FFMPEG || "ffmpeg",
      [
        "-loglevel",
        "error",
        "-y",
        "-i",
        "pipe:0",
        "-compression_level",
        "10",
        "-map_metadata",
        "-1",
        "-metadata_header_padding",
        "0",
        fileURLToPath(new URL(name + ".flac", dir)),
      ],
      { input: data },
    );
  } else writeFileSync(new URL(name + ".wav", dir), data);
}
function bell(at, note, amp = 1, duration = 1.48) {
  const f = tau * pitch(note);
  mix(at, duration, (t, u) => {
    const phase = f * t;
    return (
      amp *
      Math.min(1, t * 230) *
      (1 - u) ** 2 *
      (sin(phase) * 0.65 +
        sin(phase * 1.002) * 0.32 +
        sin(phase * 2.006) * 0.23 * exp(-3 * t) +
        sin(phase * 4.14) * 0.17 * exp(-8 * t) +
        sin(phase * 5.43) * 0.09 * exp(-12 * t))
    );
  });
}
function strings(at, note, duration, amp, attack = 0.05) {
  const f = tau * pitch(note);
  mix(at, duration, (t, u) => {
    const p = f * t + 0.075 * sin(t * 32);
    return (
      amp *
      Math.min(t / attack, 1, (1 - u) * 6) *
      (0.53 * sin(p) +
        0.38 * sin(p * 1.004) +
        0.23 * sin(p * 2) +
        0.14 * sin(p * 2.996) +
        0.08 * sin(p * 4.01) +
        0.052 * sin(p * 5))
    );
  });
}
function bass(at, note, duration, amp) {
  const f = tau * pitch(note);
  mix(
    at,
    duration,
    (t, u) =>
      amp *
      (1 - u) ** 1.6 *
      Math.min(1, t * 180) *
      (sin(f * t) + 0.36 * sin(f * t * 2) + 0.15 * sin(f * t * 3)),
  );
}
function sleigh(at, amp) {
  for (let i = 0; i < 6; i++) {
    const freq = tau * (3800 + random() * 4850);
    mix(
      at + random() * 0.026,
      0.16,
      (t, u) =>
        amp * exp(-31 * t) * sin(freq * t) * (0.5 + 0.5 * noise()) * (1 - u),
    );
  }
}
function snare(at, amp, d = 0.12) {
  let prev = 0;
  mix(at, d, (t, u) => {
    const r = noise(),
      hiss = r - prev * 0.73;
    prev = r;
    return (
      amp *
      (1 - u) ** 3 *
      (0.65 * hiss + 0.5 * sin(tau * (185 - 45 * u) * t) + 0.2 * sin(2147 * t))
    );
  });
}
function kick(at, amp) {
  mix(
    at,
    0.32,
    (t, u) =>
      amp * (1 - u) ** 3 * sin(tau * (65 * t + 2.8 * (1 - exp(-40 * t)))),
  );
}
render(
  "christmas",
  32,
  () => {
    const chords = [
      [48, 52, 55, 60],
      [41, 48, 53, 57],
      [43, 50, 55, 59],
      [45, 52, 57, 60],
      [50, 53, 57, 62],
    ];
    const progression = [0, 0, 0, 0, 1, 0, 4, 2, 0, 3, 1, 2, 3, 1, 2, 0];
    const melody = [
      [76, 76, 76, null, 76, 76, 76, null],
      [76, 79, 72, 74, 76, null, null, null],
      [77, 77, 77, 77, 77, 76, 76, 76],
      [76, 74, 74, 76, 74, null, 79, null],
      [76, 76, 76, null, 76, 76, 76, null],
      [76, 79, 72, 74, 76, null, null, null],
      [77, 77, 77, 77, 77, 76, 76, 76],
      [79, 79, 77, 74, 72, null, null, null],
      [84, null, 79, 76, 79, null, 76, null],
      [81, 79, 76, null, 72, null, 76, null],
      [77, null, 81, null, 84, 81, 79, 77],
      [79, null, 74, 71, 74, null, 79, null],
      [81, null, 79, 76, 72, null, 76, 79],
      [77, 81, 84, null, 81, 79, 77, null],
      [74, 79, 83, null, 86, null, 83, 79],
      [84, null, 79, 76, 72, null, 67, null],
    ];
    melody.forEach((bar, b) => {
      const start = b * 2,
        chord = chords[progression[b]];
      chord.slice(1).forEach((n) => strings(start, n, 2.08, 0.117, 0.18));
      for (let j = 0; j < 4; j++) {
        const at = start + j * 0.5;
        bass(at, chord[0] - 12 + (j === 2 ? 7 : 0), 0.49, 0.47);
        if (j % 2 === 0) kick(at, 0.23);
        else snare(at, 0.065);
        chord
          .slice(1)
          .forEach((n, k) => bass(at + 0.248 + k * 0.006, n + 12, 0.22, 0.15));
        sleigh(at, 0.062);
        sleigh(at + 0.254, 0.03);
      }
      bar.forEach((n, j) => {
        if (!n) return;
        const at = start + j * 0.25 + (j % 2 ? 0.013 : 0);
        bell(at, n, 0.55 + random() * 0.06, 1.02);
        if (j % 2 === 0) bell(at, n + 12, 0.108, 0.8);
        strings(at, n - 12, bar[j + 1] ? 0.23 : 0.425, 0.19, 0.014);
      });
      if (b % 2 === 1)
        for (let j = 0; j < 4; j++)
          bell(start + 1.5 + j * 0.125, chord[j] + 24, 0.18, 0.83);
    });
  },
  { loop: true, room: 0.36 },
);
render(
  "suspense",
  10,
  () => {
    const harmony = [
      [38, 45, 53, 57],
      [34, 41, 50, 53],
      [31, 38, 46, 53],
      [33, 40, 49, 55],
      [33, 40, 49, 58],
    ];
    harmony.forEach((chord, b) => {
      const t = b * 2;
      chord.forEach((n) => strings(t, n, 2.02, 0.16 + b * 0.025, 0.31));
      for (let i = 0; i < 16; i++) {
        const at = t + i * 0.125;
        if (i % 4 === 0 || (b >= 3 && i % 2 === 0)) {
          kick(at, 0.46);
          bass(at, chord[0], 0.36, 0.62);
        }
        strings(at, chord[1 + (i % 3)] + 12, 0.12, 0.115 + 0.022 * b, 0.012);
        if (i % 4 === 0 || (b === 4 && i % 2 === 0))
          bell(at, chord[3 - ((i / 2) % 2)] + 24, 0.28, 0.81);
        if (i % 2 === 0 || b > 2) sleigh(at, 0.026);
        if (b >= 3) snare(at, 0.04 + (0.1 * (at - 6)) / 4, 0.11);
      }
    });
  },
  { loop: true, room: 0.32 },
);
render("countdown", 0.29, () => {
  bell(0, 81, 0.58, 0.225);
  mix(
    0,
    0.17,
    (t, u) => 0.38 * sin(tau * 880 * t) * Math.min(t * 180, 1, (1 - u) * 4),
  );
});
render(
  "whistle",
  0.83,
  () => {
    let p = 0;
    mix(0, 0.73, (t, u) => {
      p +=
        (tau *
          (1880 +
            290 * Math.min(1, t * 23) +
            30 * sin(151 * t) -
            370 * u ** 6)) /
        rate;
      return (
        (0.68 + 0.24 * sin(t * 208)) *
        Math.min(1, t * 67, (1 - u) * 5) *
        (sin(p) + 0.35 * sin(p * 1.025) + 0.12 * noise())
      );
    });
  },
  { level: 0.58 },
);
render(
  "quack",
  0.79,
  () => {
    for (const [start, d, f] of [
      [0, 0.27, 1],
      [0.34, 0.31, 0.83],
    ]) {
      let p = 0;
      mix(start, d, (t, u) => {
        const hz = f * (270 + 95 * sin(u * 4.2) - 54 * u + 9 * noise());
        p += (tau * hz) / rate;
        let voice = 0;
        for (let h = 1; h < 13; h++) {
          const frequency = h * hz;
          voice +=
            sin(p * h) *
            (0.31 / h +
              exp(-(((frequency - 1010) / 320) ** 2)) +
              0.59 * exp(-(((frequency - 1780) / 310) ** 2)));
        }
        return (voice + 0.23 * noise()) * (1 - u) ** 0.73 * Math.min(t * 72, 1);
      });
    }
  },
  { room: 0.3 },
);
render(
  "water",
  8,
  () => {
    let low = 0,
      mid = 0;
    mix(0, 8, (t) => {
      const r = noise();
      low += 0.046 * (r - low);
      mid += 0.29 * (r - mid);
      return (
        (0.5 + 0.18 * sin(tau * t * 0.625) + 0.1 * sin(tau * t * 1.25)) *
        (low + 0.13 * mid + 0.041 * r)
      );
    });
    for (let i = 0; i < 930; i++) {
      const f = 260 + random() ** 2 * 1800,
        amp = 0.015 + random() ** 4 * 0.096;
      mix(
        random() * 8,
        0.086,
        (t, u) =>
          amp *
          exp(-u * 6) *
          sin(tau * t * f * (1 + 0.23 * u)) *
          Math.min(1, t * 500),
      );
    }
  },
  { loop: true },
);
render("chime", 0.69, () => {
  bell(0, 84, 0.65, 0.55);
  bell(0.075, 91, 0.49, 0.57);
  bell(0.14, 96, 0.21, 0.44);
});
render(
  "celebration",
  3.4,
  () => {
    const fanfare = [
      [0, 67],
      [0.14, 72],
      [0.28, 76],
      [0.46, 79],
      [0.79, 76],
      [0.98, 79],
      [1.19, 84],
    ];
    fanfare.forEach(([at, n], i) => {
      const end = i === 6;
      bell(at, n, 0.57, end ? 1.9 : 0.68);
      strings(at, n - 12, end ? 1.53 : 0.24, 0.4, 0.015);
      strings(at, n - 24, end ? 1.42 : 0.21, 0.28, 0.015);
      kick(at, 0.32);
      sleigh(at, 0.073);
    });
    for (const n of [36, 48, 55, 60, 64, 67])
      strings(1.19, n, 1.53, 0.22, 0.044);
    for (let i = 0; i < 11; i++)
      bell(1.29 + i * 0.092, [76, 79, 84, 88, 91][i % 5], 0.22, 0.98);
    for (let i = 0; i < 12; i++) snare(i * 0.095, 0.13);
  },
  { room: 0.42 },
);
render(
  "drumroll",
  1.19,
  () => {
    for (let i = 0; i < 32; i++)
      snare(
        0.036 * i + random() * 0.005,
        (0.15 + 0.78 * (i / 32) ** 2) * (i % 2 ? 0.79 : 1),
        0.115,
      );
  },
  { room: 0.3 },
);
render(
  "applause",
  3.5,
  () => {
    // Each audience member claps at an independent tempo and hand resonance.
    for (let j = 0; j < 56; j++) {
      const freq = tau * (620 + random() * 1010),
        space = 0.22 + random() * 0.22;
      for (
        let at = random() * 0.45;
        at < 3.25;
        at += space * (0.75 + random() * 0.5)
      ) {
        const amp = (0.25 + random() * 0.75) * Math.min(1, (3.25 - at) * 0.88);
        let prev = 0;
        mix(at, 0.127, (t, u) => {
          const n = noise(),
            crack = n - 0.78 * prev;
          prev = n;
          return (
            amp *
            (0.68 * crack +
              0.65 * sin(t * freq) * exp(-72 * t) +
              0.17 * sin(t * freq * 1.45)) *
            exp(-u * 6)
          );
        });
      }
    }
  },
  { room: 0.68 },
);
render(
  "tick",
  0.16,
  () => {
    for (const [start, freq] of [
      [0, 1890],
      [0.008, 1240],
    ]) {
      mix(
        start,
        0.105,
        (t) =>
          exp(-78 * t) *
          (0.69 * sin(tau * freq * t) +
            0.34 * sin(tau * freq * 1.67 * t) +
            noise() * 0.68),
      );
    }
  },
  { room: 0.13 },
);
render(
  "cheer",
  3.24,
  () => {
    // Staggered rising voices, with individual pitch slides, claps and room wash.
    for (let j = 0; j < 128; j++) {
      const at = random() * 2.55,
        duration = Math.min(3.22 - at, 0.52 + 1.42 * random());
      const f = 165 + 315 * random(),
        slide = 0.12 + 0.6 * random();
      let p = 0;
      mix(at, duration, (t, u) => {
        p +=
          (tau *
            f *
            (1 +
              slide * sin(3.4 * u) +
              0.021 * sin(32 * t + j) +
              0.013 * noise())) /
          rate;
        return (
          (0.39 + 0.21 * (at + t)) *
          sin(Math.PI * u) ** 1.5 *
          (sin(p) +
            0.55 * sin(2 * p) +
            0.24 * sin(3 * p) +
            0.13 * sin(5 * p) +
            noise() * 0.25)
        );
      });
    }
    for (let i = 0; i < 410; i++) {
      const at = random() * 3.08;
      mix(at, 0.12, (t, u) => (1 - u) ** 4 * (1 + at * 0.71) * noise());
    }
    let fast = 0,
      slow = 0;
    mix(0, 3.24, (t, u) => {
      const n = noise();
      fast += 0.6 * (n - fast);
      slow += 0.08 * (n - slow);
      return (fast - slow) * (1 + u * 3.4) * Math.min(1, t * 4, (1 - u) * 14);
    });
  },
  { room: 0.72 },
);
render(
  "click",
  0.043,
  () => {
    mix(
      0,
      0.043,
      (t) =>
        exp(-135 * t) *
        (0.68 * noise() + sin(tau * 970 * t) + 0.45 * sin(tau * 2630 * t)),
    );
    mix(
      0.008,
      0.023,
      (t) => exp(-180 * t) * (0.35 * noise() + 0.7 * sin(tau * 591 * t)),
    );
  },
  { room: 0 },
);
render(
  "spin",
  0.88,
  () => {
    for (const [i, n] of [72, 76, 79, 84, 88].entries()) {
      const f = pitch(n);
      mix(
        0.062 * i,
        0.56,
        (t) =>
          exp(-7 * t) *
          (sin(tau * f * t) +
            0.42 * sin(tau * 2.015 * f * t) +
            0.23 * sin(tau * 3.97 * f * t)),
      );
    }
    mix(0, 0.62, (t, u) => noise() * 0.19 * sin(Math.PI * u) ** 2);
  },
  { room: 0.24 },
);

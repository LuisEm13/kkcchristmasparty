import { buffer, slots, musicCue, signature, cues } from "./library";
import { crossing, stages } from "./motion";
import { dial, tickTimes, SPIN_MS } from "./spin";
import { get, report } from "./store";

// This is the sole output graph. The projector never creates an AudioContext.
// The origin-wide lock also covers accidental duplicate organizer tabs.
let ctx,
  master,
  music,
  fx,
  owner = false,
  waiting = false,
  release,
  session,
  previewVoice;
let request = 0,
  retry,
  previewToken = 0;
const projector = () => location.hash === "#presentation";

function ramp(param, value, seconds = 0.035) {
  const now = ctx.currentTime;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
  else {
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
  }
  param.linearRampToValueAtTime(value, now + seconds);
}
function setLevels(db) {
  ramp(master.gain, db.mute ? 0 : 1);
  ramp(music.gain, db.settings.music / 100);
  ramp(fx.gain, db.settings.sfx / 100);
}
let unavailable = false;
export function unlock() {
  if (projector() || unavailable) return;
  try {
    if (!window.AudioContext) throw Error();
    enableAudio();
  } catch {
    unavailable = true;
    report(
      "Audio unavailable. You can continue the draw silently or reload to retry.",
    );
  }
}
function enableAudio() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: "interactive" });
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.19;
    master = ctx.createGain();
    music = ctx.createGain();
    fx = ctx.createGain();
    music.connect(master);
    fx.connect(master);
    master.connect(limiter);
    limiter.connect(ctx.destination);
    master.gain.value = 0;
    ctx.onstatechange = () => {
      sync(get());
    };
  }
  if (ctx.state === "suspended") ctx.resume().catch(report);
  if (get()) sync(get());
}
const wheelOnly = new Set(["spin", "click"]);
const raceOnly = new Set([
  "water",
  "tick",
  "countdown",
  "cheer",
  "whistle",
  "quack",
]);
export async function prepare(
  db,
  game = db.active?.game ?? db.result?.record.game,
) {
  if (!ctx || projector()) return {};
  const audio = {};
  await Promise.all(
    slots.map(async (key) => {
      if (
        db.sounds?.[key]?.muted ||
        (game === "wheel" ? raceOnly : wheelOnly).has(key)
      )
        return;
      const config =
        db.active ||
        db.result?.record ||
        (game === "wheel" ? db.wheel : db.config);
      if (!config[musicCue(key) ? "music" : "sfx"]) return;
      if (db.result && !["applause", "celebration", "drumroll"].includes(key))
        return;
      try {
        audio[key] = await buffer(ctx, key, db.sounds?.[key]);
      } catch {
        report("Could not play " + cues[key] + ". Check Audio in Settings.");
        if (db.sounds?.[key]?.id)
          audio[key] = await buffer(ctx, key).catch(() => null);
      }
    }),
  );
  return audio;
}
function stop(voice, fade = 0.055) {
  if (!voice) return;
  ramp(voice.envelope.gain, 0, fade);
  voice.source.stop(ctx.currentTime + fade + 0.01);
}
// All timing is expressed in seconds on the audio hardware clock. Future
// sources can be cancelled together when the organizer pauses the race.
function play(
  clip,
  bus,
  {
    when = ctx.currentTime,
    volume = 1,
    loop = false,
    offset = 0,
    length = Infinity,
    attack = 0.009,
    fade = 0.045,
    rate = 1,
  } = {},
) {
  if (!clip) return;
  const at = Math.max(when, ctx.currentTime);
  if (loop) offset %= clip.duration;
  const duration = loop
    ? length
    : Math.min(length, (clip.duration - offset) / rate);
  if (duration <= 0) return;
  const source = ctx.createBufferSource(),
    envelope = ctx.createGain();
  source.buffer = clip;
  source.loop = loop;
  source.playbackRate.value = rate;
  source.connect(envelope);
  envelope.connect(bus);
  const level = envelope.gain;
  level.setValueAtTime(0, at);
  level.linearRampToValueAtTime(volume, at + Math.min(duration * 0.25, attack));
  if (Number.isFinite(duration)) {
    level.setValueAtTime(
      volume,
      at + duration - Math.min(duration * 0.65, fade),
    );
    level.linearRampToValueAtTime(0, at + duration);
  }
  source.addEventListener(
    "ended",
    () => {
      source.disconnect();
      envelope.disconnect();
    },
    { once: true },
  );
  source.start(at, offset);
  if (Number.isFinite(duration)) source.stop(at + duration + 0.002);
  return { source, envelope };
}
export function stopPreview() {
  previewToken++;
  if (previewVoice) {
    stop(previewVoice);
    previewVoice = null;
  }
}
export async function preview(slot, done) {
  stopPreview();
  unlock();
  if (!ctx) throw Error("Audio playback is unavailable in this browser.");
  const token = previewToken,
    db = get();
  const clip = await buffer(ctx, slot, db.sounds?.[slot]);
  if (token !== previewToken || get().active || get().result || projector())
    return;
  previewVoice = play(clip, musicCue(slot) ? music : fx, {
    attack: 0.02,
    fade: 0.18,
  });
  previewVoice.source.onended = () => {
    if (token !== previewToken) return;
    previewVoice = null;
    done();
  };
}
function clear() {
  request++;
  clearTimeout(retry);
  if (session) {
    clearInterval(session.timer);
    for (const voice of session.voices) stop(voice);
    session = null;
  }
}
function takeLock() {
  if (waiting || owner) return;
  if (!navigator.locks) {
    owner = true;
    sync(get());
    return;
  }
  waiting = true;
  navigator.locks
    .request("kkc-speakers", { ifAvailable: true }, async (lock) => {
      waiting = false;
      const db = get();
      if (!db || projector() || (!db.active && !db.result)) return;
      if (!lock) {
        clearTimeout(retry);
        retry = setTimeout(() => sync(get()), 600);
        return;
      }
      owner = true;
      await new Promise((resolve) => {
        release = resolve;
        sync(db);
      });
    })
    .catch(report);
}
function silence() {
  clear();
  owner = false;
  release?.();
  release = null;
}
window.addEventListener("pagehide", () => {
  stopPreview();
  silence();
});
export function sync(db) {
  if (!ctx || !db || unavailable) return;
  if (projector()) {
    stopPreview();
    silence();
    return;
  }
  setLevels(db);
  const active = db.active,
    result = db.result,
    r = active || result?.record;
  if (!r) {
    silence();
    return;
  }
  stopPreview();
  if (ctx.state !== "running") {
    silence();
    return;
  }
  if (!owner) {
    takeLock();
    return;
  }
  if (active?.paused) {
    clear();
    return;
  }
  const key = [
    r.id,
    active?.started,
    active?.revealed,
    result?.revealAt,
    signature(db),
  ].join(":");
  if (session?.key === key) return;
  // Play the landing once, only for the spin that was actually in progress.
  // Restoring a saved announcement or changing levels must not replay it.
  const justStopped =
    active?.game === "wheel" &&
    active.landed &&
    session?.id === active.id &&
    session.spinning === active.started;
  const continuing = r.game === "race" && session?.id === r.id && result;
  if (!continuing) clear();
  else {
    // Permit the one fanfare to ring over the transition to the first reveal.
    for (const v of session.voices) if (v.slot !== "celebration") stop(v);
    clearInterval(session.timer);
  }
  const serial = ++request;
  const voices = continuing ? session.voices : new Set();
  session = { key, id: r.id, voices };
  if (active?.game === "wheel" && !active.landed)
    session.spinning = active.started;
  prepare(db)
    .then((audio) => {
      if (serial !== request || !owner) return;
      const duck = ctx.createGain();
      const dip = ctx.createGain();
      duck.connect(dip);
      dip.connect(music);
      const now = ctx.currentTime;
      const wall = Date.now();
      const audible = (k) =>
        audio[k] && !db.sounds?.[k]?.muted && (musicCue(k) ? r.music : r.sfx);
      function cue(slot, when, options = {}) {
        if (!audible(slot)) return;
        const voice = play(audio[slot], musicCue(slot) ? duck : fx, {
          when,
          ...options,
        });
        if (!voice) return;
        voice.slot = slot;
        voices.add(voice);
        voice.source.onended = () => voices.delete(voice);
      }
      if (r.game === "wheel") {
        if (result) {
          if (result.lastSpin) return;
          const at = now + (result.revealAt - wall) / 1000;
          if (at > now - 0.5) {
            cue("celebration", at, { length: 2.2, volume: 0.76, fade: 0.32 });
            cue("applause", at + 1.35, { length: 3, volume: 0.61, fade: 0.6 });
          }
          return;
        }
        if (r.landed) {
          if (justStopped) {
            cue("chime", now, { length: 0.92, attack: 0.002, volume: 0.77 });
            cue("applause", now + 0.25, {
              length: 2.45,
              volume: 0.61,
              fade: 0.54,
            });
            cue("celebration", now + 0.42, {
              length: 1.75,
              volume: 0.32,
              fade: 0.42,
            });
          }
          return;
        }
        const start = now + (r.started - wall) / 1000;
        const end = start + SPIN_MS / 1000;
        if (start > now - 0.55)
          cue("spin", start, { length: 0.84, volume: 0.48 });
        bed("christmas", start, end - 1.5, 0.52, 0.45, 1.8);
        bed("suspense", end - 3.3, end - 0.55, 0.18, 1.15, 1.45);
        if (audible("click"))
          for (const ms of tickTimes(dial(r))) {
            const at = start + ms / 1000;
            if (at >= now)
              cue("click", at, {
                length: 0.037,
                attack: 0.001,
                fade: 0.008,
                volume: 0.4,
                rate: 1,
              });
          }
        bed("drumroll", end - 1.9, end - 0.7, 0.1, 0.38, 0.7);
        return;
      }
      if (result) {
        const at = now + (result.revealAt - wall) / 1000;
        if (!Number.isFinite(at)) return;
        const roll = Math.min(1.15, at - now);
        if (roll > 0.03)
          cue("drumroll", at - roll, {
            length: roll,
            volume: 0.69,
            loop: true,
            offset: 1.15 - roll,
            fade: 0.025,
          });
        if (at > now - 0.18)
          cue("applause", at, {
            volume: 0.75,
            length: 4,
            fade: 0.5,
            attack: 0.04,
          });
        return;
      }
      const start = now + (r.started + 3000 - wall) / 1000;
      const end = start + r.duration,
        first = start + crossing(r, 0);
      const spans = stages(r.duration);
      const suspense = end - spans.build;
      function bed(slot, from, to, volume, attack, fade, origin = from) {
        const when = Math.max(from, now);
        if (to > when)
          cue(slot, when, {
            length: to - when,
            offset: when - origin,
            volume,
            attack,
            fade,
            loop: true,
          });
      }
      // For short races, begin directly in the final movement.
      if (r.duration > 10)
        bed("christmas", start, suspense + 0.84, 0.86, 0.48, 0.84);
      bed(
        "suspense",
        suspense,
        end + 0.18,
        0.84,
        r.duration > 10 ? 0.84 : Math.min(0.34, 0.1 * r.duration),
        Math.min(0.52, 0.16 * r.duration),
        end - 10,
      );
      // Cue on whole remaining seconds, including after a pause or reload.
      for (let seconds = Math.min(r.duration, 10); seconds >= 1; seconds--) {
        const at = end - seconds;
        if (at >= now)
          cue("tick", at, {
            volume: 0.29 + 0.021 * (10 - seconds),
            length: 0.19,
            fade: 0.04,
            rate: seconds % 2 ? 1.06 : 1,
          });
      }
      bed(
        "cheer",
        end - spans.zoom,
        end + 0.22,
        0.64,
        spans.zoom * 0.39,
        Math.min(0.42, spans.zoom * 0.32),
        end - spans.zoom,
      );
      // Brighten the musical build before the finish chimes duck the mix.
      if (audible("suspense") && now < end) {
        dip.gain.setValueAtTime(1, Math.max(now, end - spans.zoom));
        dip.gain.linearRampToValueAtTime(1.2, end);
      }
      bed("water", start, end, 0.21, 0.64, 0.5);
      for (let i = 3; i > 0; i--) {
        const at = start - i;
        if (at >= now - 0.45)
          cue("countdown", at, { length: 0.64, volume: 0.7, fade: 0.09 });
      }
      if (start >= now - 0.26)
        cue("whistle", start, { length: 1.18, volume: 0.67, fade: 0.12 });
      // Shorten chimes to fit close finishes, retaining a distinct onset for every
      // winner. Very dense draws share headroom rather than piling up long tails.
      const gap = r.count > 1 ? crossing(r, 1) - crossing(r, 0) : 1;
      for (let i = 0; i < r.count; i++) {
        const at = start + crossing(r, i);
        if (at < now) continue;
        const length =
          i === r.count - 1
            ? 0.51
            : Math.min(0.82, Math.max(Math.min(0.035, gap * 4), gap * 0.94));
        cue("chime", at, {
          length,
          volume: 0.78 * Math.min(1, Math.sqrt(gap / 0.045)),
          fade: Math.min(0.14, length * 0.45),
          attack: 0.002,
          rate: 1 + (i % 4) * 0.028,
        });
      }
      if (end + 0.36 > now)
        cue("celebration", end + 0.36, {
          volume: 0.75,
          length: 1.87,
          fade: 0.39,
        });
      // Reserve space in the music for the whistle, quacks and winning stretch.
      const level = duck.gain;
      if (audible("whistle") && now < start + 1.3 && first > start + 1.54) {
        level.setValueAtTime(0.42, Math.max(now, start));
        level.linearRampToValueAtTime(1, start + 1.3);
      }
      if (audible("chime") || audible("celebration")) {
        level.setValueAtTime(1, Math.max(now, first - 0.24));
        level.linearRampToValueAtTime(0.36, Math.max(now + 0.01, first));
      }
      let next = start + 2.45;
      if (next < now) next += Math.ceil((now - next) / 6.7) * 6.7;
      function ambient() {
        if (
          !audible("quack") ||
          next >= Math.min(first - 1.65, end - spans.zoom - 1.2)
        ) {
          clearInterval(session.timer);
          return;
        }
        if (next < ctx.currentTime + 2) {
          if (next >= ctx.currentTime) {
            cue("quack", next, { length: 1.08, volume: 0.54, fade: 0.09 });
            // An isolated dip envelope avoids changing already scheduled automation.
            dip.gain.setValueAtTime(1, next - 0.09);
            dip.gain.linearRampToValueAtTime(0.63, next);
            dip.gain.setValueAtTime(0.63, next + 0.45);
            dip.gain.linearRampToValueAtTime(1, next + 1.14);
          }
          next += 6.7;
        }
      }
      session.timer = setInterval(ambient, 600);
      ambient();
    })
    .catch(report);
}

import { leanEffects } from "./Festival";
import { sheet } from "./duck";
import {
  START,
  FINISH,
  crossing,
  phase,
  position,
  swimmer,
  depthAt,
} from "./motion";
import { place } from "./model";
const img = (src) => {
  const a = new Image();
  a.src = src;
  return a;
};
const ready = (a) => a.complete && a.naturalWidth > 0;
export function track(canvas, r, s, invalidate) {
  const ctx = canvas.getContext("2d", { alpha: false }),
    bg = img(s.background || "/pascua-village.webp"),
    bridge = s.background ? null : img("/bridge.svg"),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  const low = s.quality === "Low",
    high = s.quality === "High",
    n = r.order.length;
  const racers = r.order.map((p, i) => ({
    p,
    i,
    end: crossing(r, i),
    profile: swimmer(r, p),
  }));
  const ranking = racers.slice(),
    tile = Math.min(
      n > 180 ? 112 : n > 30 ? 160 : 256,
      Math.floor(4096 / Math.ceil(Math.sqrt(n))),
    ),
    atlas = sheet(racers, tile);
  let density, w, h, river, scale, lighting, reflection, bridgeLayer;
  function resize() {
    if (
      w === canvas.clientWidth &&
      h === canvas.clientHeight &&
      density === devicePixelRatio
    )
      return;
    density = devicePixelRatio;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    scale = Math.min(
      devicePixelRatio,
      high ? 2 : 1,
      (low ? 1280 : high ? 3840 : 1920) / Math.max(1, w),
    );
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    river = ctx.createLinearGradient(0, h * 0.24, 0, h);
    river.addColorStop(0, "#123c66");
    river.addColorStop(0.13, "#205f9f");
    river.addColorStop(0.48, "#278bcb");
    river.addColorStop(0.9, "#0f5490");
    river.addColorStop(1, "#123460");
    lighting = ctx.createRadialGradient(
      w * 0.64,
      h * 0.59,
      0,
      w * 0.64,
      h * 0.59,
      w * 0.74,
    );
    lighting.addColorStop(0, "#fff4ad36");
    lighting.addColorStop(0.4, "#f8b7420c");
    lighting.addColorStop(0.79, "#0a11614d");
    lighting.addColorStop(1, "#04053ab5");
    reflection = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.43);
    reflection.addColorStop(0, "#fff5b2cf");
    reflection.addColorStop(1, "#ffd48200");
  }
  const observer = new ResizeObserver(() => {
    resize();
    invalidate();
  });
  bg.onload = invalidate;
  if (bridge) bridge.onload = invalidate;
  document.fonts.ready.then(invalidate);
  observer.observe(canvas);
  resize();
  function line(x, label) {
    if (x < 0 || x > w) return;
    const size = Math.min(16, Math.max(5, w * 0.0085)),
      y0 = h * 0.262;
    // The leading edge of the checkers stays at the exact crossing coordinate.
    for (let y = y0, j = 0; y < h; y += size, j++) {
      ctx.fillStyle = j % 2 ? "#fff9e8" : "#15233f";
      ctx.fillRect(x, y, size + 0.5, size + 0.5);
      ctx.fillStyle = j % 2 ? "#15233f" : "#fff9e8";
      ctx.fillRect(x + size, y, size, size + 0.5);
    }
    ctx.fillStyle = "#fff5dc";
    ctx.fillRect(x + 2 * size, y0, size, h - y0);
    ctx.fillStyle = "#ce1832";
    ctx.beginPath();
    for (let y = y0; y < h; y += size * 2) {
      ctx.moveTo(x + 2 * size, y + size);
      ctx.lineTo(x + 3 * size, y);
      ctx.lineTo(x + 3 * size, y + size);
      ctx.lineTo(x + 2 * size, y + size * 2);
    }
    ctx.fill();
    const f = Math.max(11, Math.min(h * 0.035, w * 0.016)),
      width = f * 5.7;
    const center = Math.max(
      width / 2 + 4,
      Math.min(w - width / 2 - 4, x + size),
    );
    ctx.fillStyle = label === "START" ? "#773414" : "#990e22";
    ctx.strokeStyle = "#ffda6b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(center - width / 2, y0 - f * 1.75, width, f * 1.9, f * 0.47);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff8df";
    ctx.font = "1000 " + f + 'px "Nunito Variable",sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(label, center, y0 - f * 0.42);
  }
  function drawBridge(x, width) {
    const height = (width * 134) / 480;
    // Rasterize once at display density, even when the camera zooms.
    const pixels = Math.ceil(width * scale);
    if (!bridgeLayer || bridgeLayer.width !== pixels) {
      bridgeLayer = document.createElement("canvas");
      bridgeLayer.width = pixels;
      bridgeLayer.height = Math.ceil(height * scale);
      bridgeLayer
        .getContext("2d")
        .drawImage(bridge, 0, 0, pixels, bridgeLayer.height);
    }
    ctx.drawImage(bridgeLayer, x, h * 0.289 - height, width, height);
    if (low) return;
    ctx.fillStyle = reflection;
    for (const post of [0.055, 0.34, 0.66, 0.945])
      for (let i = 0; i < 10; i++) {
        const len = width * (0.023 + 0.024 * Math.sin(i * 1.7) ** 2);
        ctx.fillRect(
          x + width * post - len * 0.5,
          h * (0.29 + i * 0.011),
          len,
          1 + (i % 3),
        );
      }
  }
  const depthOrder = (a, b) => a.y - b.y || a.profile.key - b.profile.key;
  const placed = [];
  const base = 0.146 + 0.066 * Math.exp(-n / 20);
  const sizeFactor = { Small: 0.82, Medium: 1, Large: 1.18 }[s.size] || 1;
  function draw(time, sort) {
    if (w < 1 || h < 1) return [];
    const frame = phase(r, time);
    const reduced = motion.matches;
    const { t, left } = frame;
    const build = reduced ? 0 : frame.build,
      zoom = reduced ? 0 : frame.zoom;
    // Use a weighted average biased toward the front, not a hard lock
    // on the leader. Hand the camera over to the finish during the chase.
    let weight = 0,
      focus = 0;
    const baseSize = Math.min(w * 0.17, h * base) * sizeFactor;
    for (const d of racers) {
      const { profile } = d;
      d.pos = position(r, d.p, d.i, t, frame, profile, d.end);
      const depth = depthAt(profile, frame, reduced);
      d.size = baseSize * (0.92 + 0.15 * depth);
      const bob = reduced
        ? 0
        : Math.sin(
            frame.speedTime * (3.7 + 0.65 * profile.rhythm) + profile.offset,
          ) *
          d.size *
          0.036;
      d.y = h * 0.29 + 0.51 * d.size + depth * (h * 0.7 - 0.96 * d.size) + bob;
      d.x = w * d.pos - d.size * 0.486;
      const delta = d.pos - frame.center;
      const pull = Math.exp(delta * 12);
      weight += pull;
      focus += pull * delta;
    }
    racers.sort(depthOrder);
    if (sort)
      ranking.sort(
        (a, b) =>
          b.pos - a.pos ||
          (a.pos >= FINISH ? a.end - b.end : a.profile.key - b.profile.key),
      );
    const follow = reduced
      ? 0
      : (frame.launch * (1 - frame.chase) * 0.38 * focus) / weight;
    const camera = frame.camera + follow;
    const scaleUp = 1 + zoom * 0.045;
    ctx.save();
    ctx.translate(w * 0.77 * (1 - scaleUp), h * 0.65 * (1 - scaleUp));
    ctx.scale(scaleUp, scaleUp);
    ctx.fillStyle = river;
    ctx.fillRect(0, 0, w, h);
    if (ready(bg)) {
      const bw = Math.max(w, h * 1.04),
        offset = reduced ? 0 : camera * 0.24,
        x = -(offset % 1) * bw;
      for (const i of [0, 1]) {
        const flip = (Math.floor(offset) + i) % 2;
        ctx.save();
        ctx.translate(x + bw * (i + flip) - i, 0);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(bg, 0, 0, bw, h * 0.285);
        ctx.restore();
      }
    }
    if (bridge && ready(bridge)) {
      const width = Math.min(w * 0.41, h * 0.71),
        period = w + width;
      const x = (0.45 - ((reduced ? 0 : camera * 0.27) % 1)) * period;
      drawBridge(x, width);
      if (x < 0) drawBridge(x + period, width);
    }
    if (!reduced) {
      ctx.strokeStyle = "#e6fbff60";
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1.4, h * 0.0035);
      ctx.beginPath();
      for (let i = 0; i < (low || leanEffects ? 45 : 130); i++) {
        const x =
            ((((i * 0.618 - camera * (1.05 + (i % 4) * 0.12)) % 1) + 1) % 1) *
            w,
          y = h * (0.29 + ((i * 0.397) % 1) * 0.71),
          len =
            w *
            (0.014 +
              0.009 * Math.cos(i + t * 4) +
              0.017 * build +
              0.018 * zoom);
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          x + len * 0.5,
          y + Math.sin(i + t * 2) * 4,
          x + len,
          y,
        );
      }
      ctx.stroke();
    }
    if (build > 0) {
      ctx.globalAlpha = build;
      ctx.fillStyle = lighting;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    // Speed lines stay low contrast behind the name tags.
    if (zoom > 0 && !low) {
      ctx.fillStyle = "rgba(231,252,255," + 0.3 * zoom + ")";
      for (let i = 0; i < (high ? 46 : 22); i++) {
        const y = h * (0.3 + ((i * 0.7231) % 1) * 0.69);
        const drift = i * 0.3721 - camera * (1.8 + (i % 4) * 0.28);
        const x = ((drift - Math.floor(drift)) * 1.2 - 0.15) * w;
        ctx.fillRect(x, y, w * (0.036 + 0.016 * (i % 5)) * zoom, 1 + (i % 2));
      }
    }
    // Keep the markers and beaks in one coordinate system, including zoom.
    ctx.translate(-w * follow, 0);
    line(w * (START + 0.084 - frame.camera), "START");
    const approach = Math.min(3.8, r.duration * 0.75);
    line(
      w * (FINISH + 0.155 * Math.max(0, (left / approach - 0.6) / 0.4) ** 2),
      "FINISH",
    );
    ctx.strokeStyle = "#ecffffaf";
    ctx.lineWidth = 2;
    function duck(d) {
      const { u, v, x, y, size, profile } = d;
      if (x > w + size || x < -size) return;
      const detailed =
        n < 80 || d === ranking[0] || (!low && profile.initial > 0.68);
      if (detailed) {
        ctx.beginPath();
        const wake = reduced
          ? 0
          : Math.sin(frame.speedTime * 3 + profile.offset);
        ctx.ellipse(
          x - size * 0.16,
          y + size * 0.347,
          size * (0.52 + 0.06 * wake + 0.16 * zoom),
          size * (0.072 + 0.011 * wake),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#06568750";
        ctx.fill();
        ctx.stroke();
        if (!reduced) {
          ctx.fillStyle = "#ffffffcc";
          ctx.fillRect(
            x -
              size *
                (0.59 +
                  ((frame.speedTime * 1.8 + profile.initial + 1) % 1) * 0.53),
            y + size * 0.28,
            4,
            3,
          );
        }
      }
      if (!low && build > 0 && detailed) {
        ctx.fillStyle = "rgba(250,255,255," + 0.76 * build + ")";
        ctx.beginPath();
        for (let j = 0; j < (high && n < 180 ? 5 : 2); j++) {
          const age =
            (frame.speedTime * 1.8 + j * 0.213 + profile.initial + 1) % 1;
          const radius = Math.max(1.3, size * (0.052 - 0.036 * age));
          const height =
            0.34 -
            (0.12 + 0.06 * (j % 3) + zoom * 0.1) * Math.sin(Math.PI * age);
          const sx = x - size * (0.39 + age * (0.73 + 0.52 * zoom)),
            sy = y + size * height;
          ctx.moveTo(sx + radius, sy);
          ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.drawImage(
        atlas,
        u,
        v,
        tile,
        tile,
        x - size * 0.5,
        y - size * 0.56,
        size,
        size,
      );
    }
    for (const d of racers) duck(d);
    // Leaders remain traceable even in a field hundreds of ducks deep.
    labels(ctx, ranking, s.names, t, w, h, scaleUp, follow, placed);
    if (!low && !reduced) {
      ctx.fillStyle = "#ffffffe0";
      for (let i = 0; i < (high && !leanEffects ? 90 : 42); i++) {
        const x = ((i * 0.61) % 1) * w + Math.sin(t + i) * 14,
          y = ((i * 0.437 + t * 0.1) % 1) * h;
        ctx.fillRect(x, y, (i % 4) + 1, (i % 4) + 1);
      }
    }
    ctx.restore();
    return ranking;
  }
  return {
    draw,
    stop() {
      observer.disconnect();
      bg.onload = null;
      if (bridge) bridge.onload = null;
      atlas.width = 0;
      if (bridgeLayer) bridgeLayer.width = 0;
    },
  };
}
// Labels never influence swimming positions. A little overlap is intentional.
// Paint the front group last, leaving a small gold pennant on the leader.
function labels(ctx, ranking, names, t, w, h, scale, follow, placed) {
  const font = Math.max(12, Math.min(w * 0.0175, h * 0.032));
  ctx.font = "950 " + font + 'px "Nunito Variable",sans-serif';
  ctx.textAlign = "center";
  const left = w * (0.77 * (1 - 1 / scale) + follow);
  const right = left + w / scale;
  const height = font * 1.46;
  placed.length = 0;
  const compact = ranking.length > 16;
  const limit = Math.min(ranking.length, compact ? 55 : 16);
  const fontStatus = document.fonts.status;
  for (let k = 0; k < limit; k++) {
    const d = ranking[k],
      done = t >= d.end;
    if ((!names && !done) || d.x > right + d.size * 0.12) continue;
    const text = done ? (d.placeText ??= place(d.i + 1) + " Place!") : d.p.name;
    if (d.label !== text || d.font !== font || d.fontStatus !== fontStatus) {
      d.fontStatus = fontStatus;
      d.label = text;
      d.font = font;
      d.width = ctx.measureText(text).width + font;
    }
    const width = Math.min(w * 0.245, d.width);
    const lead = k === 0;
    let x = Math.max(
      left + width / 2 + 3,
      Math.min(right - width / 2 - 3, d.x - width / 2 - d.size * 0.015),
    );
    let y = d.y - d.size * 0.13;
    const collides = (y) =>
      placed.some(
        (box) =>
          Math.abs(box.x - x) < (box.width + width) * 0.495 &&
          Math.abs(box.y - y) < height * 0.98,
      );
    if (collides(y)) {
      if (compact && k > 4) continue;
      // Prefer a nearby gap above the back. For a tight cluster let a tag
      // hang just behind its duck before accepting partial overlap.
      const anchor = x;
      search: for (const offset of [0, 0.9, 1.55]) {
        x = Math.max(left + width / 2 + 3, anchor - d.size * offset);
        for (const shift of [0, -0.6, 0.6, -1.2, 1.2, -1.8, 1.8]) {
          const test = y + shift * height;
          if (test > h * 0.29 && test < h * 0.965 && !collides(test)) {
            y = test;
            break search;
          }
        }
        x = anchor;
      }
    }
    const tag = (d.tag ??= { d });
    tag.x = x;
    tag.y = y;
    tag.width = width;
    tag.text = text;
    tag.done = done;
    tag.lead = lead;
    placed.push(tag);
    if (compact && placed.length >= 14) break;
  }
  ctx.lineJoin = "round";
  for (let i = placed.length - 1; i >= 0; i--) {
    const { x, y, width, text, done, lead, d } = placed[i];
    const gold = done || lead;
    if (x + width / 2 < d.x - d.size * 0.55) {
      ctx.strokeStyle = gold ? "#ffdf71" : "#fff9e9c0";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + width / 2, y);
      ctx.lineTo(d.x - d.size * 0.32, d.y);
      ctx.stroke();
    }
    ctx.fillStyle = gold ? "#ffdf71" : "#fff9e9f5";
    ctx.strokeStyle = gold ? "#79251b" : "#572117";
    ctx.lineWidth = Math.max(1.6, font * 0.105);
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - height / 2, width, height, font * 0.45);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gold ? "#661622" : "#491510";
    ctx.fillText(text, x, y + font * 0.35, width - font * 0.6);
  }
}

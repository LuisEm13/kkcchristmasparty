import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import { Button } from "./ui";
import { Snow, Stars, celebrate } from "./Festival";
import {
  advanceSpin,
  dismissSpin,
  matchingEntries,
  place,
  raceLabel,
  plan,
} from "./model";
import { change } from "./store";

import { SPIN_MS, REVEAL_MS, dial, progress, pointer } from "./spin";

const palette = ["#b91c1c", "#f5c451", "#630a19", "#fff3d4"];
const TAU = Math.PI * 2;
// Paint names on their wedges only. Dense fields keep equal areas even
// when the text would be too small to read.
function paint(canvas, entries, small, winner) {
  const ctx = canvas.getContext("2d");
  const n = entries.length || 12;
  const width = small
    ? 480
    : Math.min(
        3000,
        Math.max(
          1100,
          Math.ceil(canvas.clientWidth * devicePixelRatio * 1.15),
          n * 4,
        ),
      );
  canvas.width = canvas.height = width;
  ctx.translate(width / 2, width / 2);
  ctx.scale(width / 1000, width / 1000);
  const half = Math.PI / n;
  const size = Math.min(80, 1980 / n);
  const pixels = canvas.clientWidth / 1000;
  const readable = size * pixels >= 9;
  const slope = 1 / (2 * Math.tan(Math.min(half, 1.5)));
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (let i = 0; i < n; i++) {
    const color =
      i === n - 1 && i % palette.length === 0 && i > 0 ? 1 : i % palette.length;
    const selected = entries[i] && entries[i] === winner;
    ctx.fillStyle = selected ? "#ffe66c" : palette[color];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 500, -half, half);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.min(3, 155 / n);
    ctx.strokeStyle = "#ffe2a8";
    ctx.stroke();
    if (winner && !selected) {
      ctx.fillStyle = "#16051d6b";
      ctx.fill();
    }
    ctx.fillStyle =
      selected || color === 1 || color === 3 ? "#512312" : "#fff8e7";
    if (entries.length) {
      if (readable) {
        let text = entries[i].name;
        ctx.font = "900 " + size + 'px "Nunito Variable",sans-serif';
        const length = ctx.measureText(text).width;
        // Fit the narrow end of the wedge. Keep both ends of long names
        // (including identifying suffixes) when the full label won't fit.
        const fit = Math.min(
          size,
          (312 * size) / Math.max(1, length),
          (450 * size) / (length + size * slope),
        );
        const font = Math.min(size, Math.max(fit, 12 / pixels));
        const space = Math.min(312, 450 - font * slope);
        ctx.font = "900 " + font + 'px "Nunito Variable",sans-serif';
        if (fit + 0.01 < font) {
          const chars = Array.from(text);
          let keep = Math.min(chars.length - 1, Math.ceil((2 * space) / font));
          do {
            const tail = Math.max(1, Math.floor(keep / 3));
            text =
              chars.slice(0, keep - tail).join("") +
              "…" +
              chars.slice(-tail).join("");
          } while (--keep >= 3 && ctx.measureText(text).width > space);
        }
        ctx.fillText(text, 454, 0, space);
      }
    } else {
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 17 : 43;
        ctx.lineTo(
          376 + Math.cos((k * Math.PI) / 5) * r,
          Math.sin((k * Math.PI) / 5) * r,
        );
      }
      ctx.fill();
    }
    ctx.rotate(half * 2);
  }
  const shade = ctx.createRadialGradient(0, 0, 100, 0, 0, 500);
  shade.addColorStop(0, "#3b0c1d48");
  shade.addColorStop(0.34, "#fff4b60a");
  shade.addColorStop(0.89, "#fff6c408");
  shade.addColorStop(1, "#4412163b");
  ctx.fillStyle = shade;
  ctx.fillRect(-500, -500, 1000, 1000);
}
const lamps = Array.from({ length: 36 }, (_, i) => (
  <i key={i} style={{ transform: "rotate(" + i * 10 + "deg)" }} />
));
const empty = [];
export function Wheel({ entries = empty, spin, logo, small = false, onStop }) {
  const canvas = useRef();
  const painted = useRef(null);
  // IndexedDB returns new array identities even when only the volume changed.
  const slots = JSON.stringify(spin?.displayOrder);
  const geometry = useMemo(
    () => (spin ? dial(spin) : null),
    [spin?.id, spin?.index, spin?.removed, slots],
  );
  const names = geometry?.entries || entries;
  const winner =
    spin?.landed && !spin.removed
      ? names[pointer(geometry.turns, geometry.count)]
      : null;
  useLayoutEffect(() => {
    let live = true;
    const element = canvas.current;
    const signature = JSON.stringify([
      small,
      winner?.id,
      names.map((p) => [p.id, p.name]),
    ]);
    function render() {
      if (!live) return;
      const key = [
        element.clientWidth,
        devicePixelRatio,
        document.fonts.status,
        signature,
      ].join(":");
      if (painted.current === key) return;
      paint(element, names, small, winner);
      painted.current = key;
    }
    render();
    if (document.fonts.status === "loading") document.fonts.ready.then(render);
    window.addEventListener("resize", render);
    const observer = new ResizeObserver(render);
    observer.observe(element);
    return () => {
      live = false;
      observer.disconnect();
      window.removeEventListener("resize", render);
    };
  }, [names, small, winner]);
  useLayoutEffect(() => {
    if (!spin || spin.removed) return;
    const { turns } = geometry;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame,
      reveal,
      elapsed = 0;
    function draw() {
      elapsed = spin.landed
        ? SPIN_MS
        : Math.max(elapsed, Date.now() - spin.started);
      const angle =
        turns * (reduced && elapsed < SPIN_MS ? 0 : progress(elapsed));
      canvas.current.style.transform = "rotate(" + angle + "turn)";
      if (elapsed < SPIN_MS) frame = requestAnimationFrame(draw);
      else if (!spin.landed && onStop) {
        // Let the pointer and rim read as still before the highlight and
        // chime. This beat is outside the eight seconds of rotation.
        frame = requestAnimationFrame(() => {
          reveal = setTimeout(() => onStop(spin.started), 180);
        });
      }
    }
    draw();
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(reveal);
    };
  }, [geometry, spin?.started, spin?.landed, onStop]);
  return (
    <div
      className={
        "wheel-disc" + (small ? " miniature" : "") + (winner ? " landed" : "")
      }
      aria-hidden={small || undefined}
    >
      <div className="bulbs">{lamps}</div>
      <canvas
        ref={canvas}
        aria-label={
          names.length ? names.length + " wheel entries" : "Christmas wheel"
        }
      />
      <img className="hub" src={logo || "/kkc.webp"} alt="" />
      <svg className="pointer" viewBox="0 0 100 72" aria-hidden="true">
        <path
          d="M4 36L80 5Q108 35 80 67Z"
          stroke="#70370b"
          strokeWidth="5"
          strokeLinejoin="round"
          fill="#ffbd24"
        />
        <path d="M6 36L78 10 84 36Z" fill="#fff2a1" />
        <circle
          cx="76"
          cy="36"
          r="12"
          fill="#9d1025"
          stroke="#fff3b5"
          strokeWidth="5"
        />
      </svg>
    </div>
  );
}

function Announcement({ a, presentation, confetti }) {
  const { name } = a.order[a.index];
  const matches = matchingEntries(a).length;
  const available = a.order.length - matches + 1;
  const dismiss = (action) => change((d) => dismissSpin(d, a, action), true);
  const dialog = useRef(),
    sparks = useRef();
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let stop;
    const sync = () => {
      stop?.();
      if (confetti && !motion.matches) stop = celebrate(sparks.current);
    };
    sync();
    motion.addEventListener("change", sync);
    return () => {
      el.close();
      stop?.();
      motion.removeEventListener("change", sync);
    };
  }, [confetti]);
  return (
    <dialog
      ref={dialog}
      className={"spin-reveal" + (presentation ? " projected" : "")}
      aria-labelledby="reveal-title"
      aria-describedby="winning-name"
      onCancel={(e) => {
        e.preventDefault();
        if (!presentation) dismiss("close");
      }}
    >
      {confetti && <canvas ref={sparks} aria-hidden="true" />}
      <div className="callout">
        <div className="winner-ribbon">
          <Trophy fill="currentColor" />
          {place(a.index + 1)} winner
        </div>
        <h2 id="reveal-title">We Have a Winner!</h2>
        <strong
          id="winning-name"
          className={
            name.length > 46
              ? "very-long-name"
              : name.length > 19
                ? "long-name"
                : ""
          }
        >
          {name}
        </strong>
        {!presentation && (
          <>
            {available < a.count && (
              <p className="mt-3">
                Removing all {matches} matches leaves enough entries for{" "}
                {available} of {a.count} winners.
              </p>
            )}
            <div className="row">
              <Button onClick={() => dismiss("close")}>Close</Button>
              <Button className="gold" onClick={() => dismiss("remove")}>
                Remove
              </Button>
              {matches > 1 && (
                <Button onClick={() => dismiss("all")}>
                  Remove all instances
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
export function WheelStandby({ db }) {
  const { entrants, count } = plan(db, "wheel");
  return (
    <div className="standby live spinning project">
      <div className="arena">
        <div className="raceTitle">
          <img src={db.settings.logo || "/navidad/kkc.svg"} alt="" />
          <div className="grow">
            <h1>Wheel of Names</h1>
            <div className="row">
              {db.settings.name} · {entrants.length} entries
            </div>
          </div>
          <b>{count > 1 ? "0 of " + count + " Winners" : "Ready to spin"}</b>
        </div>
        <div className="spin-scene">
          <Snow />
          <Stars />
          <div className="turntable">
            <Wheel entries={entrants} logo={db.settings.logo} />
          </div>
        </div>
      </div>
    </div>
  );
}
export function WheelStage({ db, presentation = false, begin }) {
  const a = db.active ?? db.result.lastSpin;
  const [stopped, setStopped] = useState(null);
  const recorded = !!db.result;
  const done = a.index + Number(a.landed);
  const last = done === a.count;
  const manual = a.landed && !last && !a.auto;
  const showing = a.landed && !a.dismissed;
  useEffect(() => {
    if (manual || recorded || (!a.landed && stopped !== a.started)) return;
    let timer,
      failed = 0,
      cancelled = false;
    const limit = a.landed ? a.revealed + REVEAL_MS : a.started + SPIN_MS;
    async function check() {
      if (cancelled) return;
      if (Date.now() >= limit) {
        const ok = await change((d) => advanceSpin(d, a), true);
        if (cancelled || ok) return;
        failed++;
      }
      timer = setTimeout(
        check,
        failed
          ? Math.min(5000, 500 * failed)
          : Math.max(30, Math.min(500, limit - Date.now() + 4)),
      );
    }
    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [a.id, a.index, a.started, a.landed, manual, recorded, stopped]);
  const disc = (
    <Wheel
      key={a.index + ":" + !!a.removed}
      spin={a}
      onStop={setStopped}
      logo={db.settings.logo}
    />
  );
  const announcement = showing && (
    <Announcement
      a={a}
      presentation={presentation}
      confetti={db.settings.confetti}
    />
  );
  if (!presentation)
    return (
      <>
        <button
          className="spin-target"
          aria-label="Click to spin"
          disabled={!manual || showing}
          onClick={() => begin(false, "wheel")}
        >
          {disc}
        </button>
        {announcement}
      </>
    );
  return (
    <div className="live spinning project">
      <div className="arena">
        <div className="raceTitle">
          <img src={db.settings.logo || "/navidad/kkc.svg"} alt="" />
          <div className="grow">
            <h2>{raceLabel(a)}</h2>
            <div className="row">
              {db.settings.name} ·{" "}
              {a.order.length - a.index - Number(!!a.removed)} entries
            </div>
          </div>
          <b>
            {done} of {a.count} {a.count === 1 ? "Winner" : "Winners"}
          </b>
        </div>
        <div className="spin-scene">
          <Snow />
          <Stars />
          <div className="turntable">{disc}</div>
        </div>
      </div>
      {announcement}
    </div>
  );
}

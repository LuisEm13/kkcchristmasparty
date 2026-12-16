import React from "react";
import { CalendarDays, CloudCheck, MapPin, Sparkle } from "lucide-react";

export function EventLogo({ logo, className = "", alt = "" }) {
  return (
    <img
      className={logo ? className : `christmas-logo ${className}`.trim()}
      src={logo || "/kkcchristmaslogo.png?v=4"}
      alt={alt}
    />
  );
}

// Match the initial HTML while storage or a page module is loading.
export function EventLoading({ children }) {
  return (
    <div className="event-loading" role="status">
      <EventLogo alt="KKC Christmas Party" />
      <span>{children || "Loading…"}</span>
    </div>
  );
}

export function EventBanner() {
  return (
    <div className="event-banner">
      <img
        className="event-poster"
        src="/pascua.webp"
        width="2172"
        height="724"
        alt="Pascua de Navidad — KKC Christmas Celebration 2026"
        fetchPriority="high"
      />
      <Stars />
    </div>
  );
}

// The audience sees a single full-screen composition, separate from the lobby banner.
export function EventPoster({ logo }) {
  return (
    <main className="standby celebration-poster">
      <EventLogo className="poster-logo" logo={logo} alt="KKC" />
      <h1 className="poster-art">
        <img
          src="/navidad/pascua.webp"
          alt="Pascua de Navidad"
          width="1659"
          height="948"
          fetchPriority="high"
        />
        <span
          className="poster-plaque"
          role="img"
          aria-label="KKC Christmas Celebration 2026 — Kapatirang Kristiano sa Coloong Inc."
        />
      </h1>
      <div className="poster-boards">
        <div className="poster-board poster-date">
          <time dateTime="2026-12-20">
            December <b>20</b> 2026
          </time>
          <span>
            <MapPin aria-hidden="true" />
            KKC Worship Hall
          </span>
        </div>
        <div className="poster-board poster-verse">
          <h2>Luke 2:10–11</h2>
          <blockquote>
            <sup>10</sup> But the angel said to them, “Do not be afraid. I bring
            you good news that will cause great joy for all the people.
            <br />
            <sup>11</sup> Today in the town of David a Savior has been born to
            you; he is the Messiah, the Lord.”
          </blockquote>
        </div>
      </div>
    </main>
  );
}

function EventDetails() {
  return (
    <div className="event-details">
      <time dateTime="2026-12-20">
        <CalendarDays />
        December 20, 2026
      </time>
      <span>
        <MapPin />
        KKC Worship Hall
      </span>
    </div>
  );
}

export function EventFooter() {
  return (
    <footer className="noprint">
      <EventDetails />
      <small className="row">
        <CloudCheck size={17} />
        Saved locally
      </small>
    </footer>
  );
}

export const leanEffects =
  (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4;
// A single static tree per surface. Motion is composited in CSS.
export const Snow = React.memo(function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: leanEffects ? 12 : 28 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 73) % 101) + "%",
            animationDelay: -(i * 1.7) + "s",
            animationDuration: 8 + (i % 7) + "s",
            width: 2 + (i % 4),
          }}
        />
      ))}
    </div>
  );
});

export const Stars = React.memo(function Stars() {
  return (
    <div className="twinkles" aria-hidden="true">
      {[
        [5, 18],
        [18, 71],
        [31, 13],
        [47, 34],
        [52, 84],
        [61, 14],
        [77, 77],
        [87, 22],
        [96, 62],
      ].map(([left, top], i) => (
        <Sparkle
          key={left}
          fill="currentColor"
          style={{
            left: left + "%",
            top: top + "%",
            animationDelay: -i * 0.82 + "s",
          }}
        />
      ))}
    </div>
  );
});

export const FestivalFrame = React.memo(function FestivalFrame() {
  return (
    <div className="festival-frame" aria-hidden="true">
      <Snow />
    </div>
  );
});

export function celebrate(canvas) {
  const c = canvas.getContext("2d"),
    colors = ["#ffda60", "#ff425d", "#f7b15f", "#fff8e7", "#f6a024"];
  const sparks = Array.from({ length: leanEffects ? 64 : 180 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    v: 0.12 + Math.random() * 0.25,
    color: colors[i % 5],
  }));
  let frame;
  const start = performance.now();
  function draw(now) {
    if (now - start > 10000) {
      c.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    canvas.style.opacity = String(Math.min(1, (start + 10000 - now) / 1200));
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      t = now / 1000;
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    c.clearRect(0, 0, w, h);
    for (const p of sparks) {
      c.fillStyle = p.color;
      c.fillRect(
        p.x * w + Math.sin(t * 2 + p.y * 13) * 30,
        ((p.y + p.v * t) % 1) * h,
        5,
        10 * Math.cos(t * 5 + p.x * 7),
      );
    }
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.63 + i * 0.36) % 1;
      c.globalAlpha = 1 - u;
      for (let j = 0; j < (leanEffects ? 22 : 54); j++) {
        const distance = Math.sqrt(u) * w * (0.06 + (j % 2) * 0.04);
        c.fillStyle = colors[(i + j) % 5];
        c.fillRect(
          (0.1 + i * 0.27) * w + Math.cos(j * 2.4) * distance,
          (0.25 + (i % 2) * 0.25 + u * u * 0.1) * h +
            Math.sin(j * 2.4) * distance,
          5,
          5,
        );
      }
    }
    c.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    c.clearRect(0, 0, canvas.width, canvas.height);
    canvas.style.opacity = "";
  };
}

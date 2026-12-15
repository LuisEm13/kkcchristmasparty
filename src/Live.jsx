import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Maximize,
  Volume2,
  VolumeX,
  ListOrdered,
  Trophy,
  Copy,
  Download,
  ArrowRight,
  Monitor,
} from "lucide-react";
import { LiveLevels } from "./Levels";
import { Snow, Stars, celebrate } from "./Festival";
import { track } from "./track";
import { Button, Duck, go, results } from "./ui";
import { elapsed, finish, clock, place, raceLabel } from "./model";
import { crossing, stages } from "./motion";
import { change, get, subscribe, report } from "./store";

function remainingMs(duration, time) {
  return Math.max(0, duration * 1000 - Math.round(Math.max(0, time) * 1000));
}
function RaceTimer({ duration, t }) {
  const ms = remainingMs(duration, t);
  const remaining = ms / 1000;
  const tenths = Math.ceil(ms / 100);
  const final = remaining <= 10 && t >= 0;
  return (
    <strong className={final ? "closing-time" : ""} role="timer">
      {final ? (
        <>
          {clock(Math.floor(tenths / 10))}
          <span>.{tenths % 10}</span>
        </>
      ) : (
        clock(Math.ceil(remaining))
      )}
    </strong>
  );
}

// Keep a row for every finisher, including a batch crossed between frames.
const FinishLog = React.memo(function FinishLog({ order, done }) {
  const list = useRef();
  useLayoutEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [done]);
  return (
    <ol ref={list} className="finish-log" aria-label="Finish order">
      {order.slice(0, done).map((p, i) => (
        <li key={p.id}>
          <b>{place(i + 1)}</b>
          <span>{p.name}</span>
        </li>
      ))}
    </ol>
  );
});

const Leaderboard = React.memo(function Leaderboard({ board, done }) {
  return (
    <aside>
      <h3>
        <Trophy />
        Leaderboard
      </h3>
      {board.map(({ p, finished, rank }) => (
        <div key={p.id} className={"leader" + (finished ? " placed" : "")}>
          <b>{rank}</b>
          <Duck p={p} />
          <div>
            {p.name}
            {p.duplicate && <small>#{p.id.slice(0, 8)}</small>}
            {finished && <small>Finished ✓</small>}
          </div>
        </div>
      ))}
      {done > 6 && <b className="done-count">{done} finished</b>}
    </aside>
  );
});
export function Race({ db, presentation, pause, full, mute, present }) {
  const a = db.active,
    canvas = useRef(),
    [hud, set] = useState({ board: [], t: elapsed(a), done: 0 });
  useEffect(() => {
    let stopped = false,
      invalid = true,
      retryAt = 0;
    function wake() {
      if (stopped) return;
      invalid = true;
      if (frame == null) frame = requestAnimationFrame(draw);
    }
    const spans = stages(a.duration);
    let lastCue,
      board = [],
      frame,
      previous = -Infinity,
      lastHUD = -Infinity,
      lastDone = 0,
      lastDigit = null,
      lastPause = null,
      committing = false;
    const scene = track(canvas.current, a, db.settings, wake);
    const unsubscribe = subscribe(wake);
    const gap =
      1000 / ({ Low: 24, Medium: 40, High: 60 }[db.settings.quality] || 60);
    function draw(now) {
      frame = null;
      const current = get(),
        race = current.active;
      if (race?.id !== a.id) return;
      if (!race.paused) frame = requestAnimationFrame(draw);
      if (!invalid && now - previous < gap - 1) return;
      previous = now;
      const t = elapsed(race);
      const pausedChanged = lastPause !== race.paused;
      const repaint = invalid;
      invalid = false;
      let done = lastDone;
      while (done < a.count && t >= crossing(a, done)) done++;
      const ms = remainingMs(a.duration, t);
      const digit =
        t < 0 ? -Math.ceil(-t) : Math.ceil(ms / (ms <= 10000 ? 100 : 1000));
      const refresh =
        repaint ||
        pausedChanged ||
        digit !== lastDigit ||
        done !== lastDone ||
        now - lastHUD >= 90;
      let ranked;
      try {
        ranked = scene.draw(t, refresh);
      } catch (error) {
        cancelAnimationFrame(frame);
        stopped = true;
        report(
          "Race display interrupted. Reload this tab to resume the saved draw.",
        );
        console.error(error);
        return;
      }
      if (!refresh) return;
      const tick = lastDigit !== digit;
      const initial = lastHUD === -Infinity;
      lastHUD = now;
      lastDigit = digit;
      lastPause = race.paused;
      const completedFrame = lastDone === a.count;
      const previousDone = lastDone,
        previousBoard = board;
      lastDone = done;
      const leaders =
        done < 6
          ? ranked.slice(0, 6)
          : [...ranked.slice(0, 3), ...ranked.slice(done - 3, done)];
      if (
        leaders.length !== board.length ||
        leaders.some((d, i) => {
          const finished = d.end <= t;
          return board[i].p !== d.p || board[i].finished !== finished;
        })
      ) {
        board = leaders.map((d, i) => ({
          p: d.p,
          finished: d.end <= t,
          rank: d.end <= t ? d.i + 1 : i + 1,
        }));
      }
      // A paused canvas still repaints after resizes. Its HUD stays fixed.
      const cue = (t) =>
        t < 0
          ? 0
          : t < Math.min(0.58, a.duration * 0.24)
            ? 1
            : a.duration - t <= spans.sprint
              ? 4
              : a.duration - t <= spans.zoom
                ? 3
                : 2;
      if (
        initial ||
        tick ||
        pausedChanged ||
        previousDone !== done ||
        (race.board && (repaint || board !== previousBoard)) ||
        cue(t) !== lastCue
      ) {
        lastCue = cue(t);
        set({ t, board, done });
      }
      if (!race.paused) {
        if (
          completedFrame &&
          t >= a.duration + 0.85 &&
          !committing &&
          now >= retryAt
        ) {
          committing = true;
          change((d) => finish(d, a.id), true).then((ok) => {
            if (!ok) {
              retryAt = performance.now() + 2000;
              committing = false;
            }
          });
        }
      }
    }
    frame = requestAnimationFrame(draw);
    return () => {
      stopped = true;
      unsubscribe();
      cancelAnimationFrame(frame);
      scene.stop();
    };
  }, [a.id]);
  const { t, done, board } = hud;
  const spans = stages(a.duration);
  return (
    <div className={"live " + (presentation ? "project" : "")}>
      <div className="arena">
        <div className="raceTitle">
          <img alt="" src={db.settings.logo || "/navidad/kkc.svg"} />
          <div className="grow">
            <h2>{raceLabel(a)}</h2>
            <div className="row">
              {db.settings.name} · {a.order.length} ducks · {done}/{a.count}{" "}
              {a.count === 1 ? "winner" : "winners"}
            </div>
          </div>
          <RaceTimer duration={a.duration} t={t} />
        </div>
        <div className="course">
          <div className="river">
            <canvas ref={canvas} />
            {(t < Math.min(0.58, a.duration * 0.24) || a.paused) && (
              <div className="countdown">
                <span key={a.paused ? "pause" : Math.min(0, Math.floor(t))}>
                  {a.paused ? "Paused" : t >= 0 ? "GO!" : Math.ceil(-t)}
                </span>
              </div>
            )}
            {done > 0 && <FinishLog order={a.order} done={done} />}
            {t >= 0 &&
              t < a.duration &&
              !done &&
              !a.paused &&
              a.duration - t <= spans.zoom && (
                <div className="final-call">
                  {a.duration - t <= spans.sprint
                    ? "Final sprint!"
                    : "Final stretch"}
                </div>
              )}
          </div>
          {a.board && <Leaderboard board={board} done={done} />}
        </div>
      </div>
      {!presentation && (
        <div className="row controls">
          <Button icon={a.paused ? Play : Pause} onClick={pause}>
            {a.paused ? "Resume" : "Pause"}
          </Button>
          <Button icon={db.mute ? VolumeX : Volume2} onClick={mute}>
            {db.mute ? "Unmute" : "Mute"}
          </Button>
          <LiveLevels db={db} />
          <Button
            icon={ListOrdered}
            onClick={() =>
              change((d) => {
                if (d.active) d.active.board = !d.active.board;
              }, true)
            }
          >
            {a.board ? "Hide" : "Show"} leaderboard
          </Button>
          <Button icon={Monitor} onClick={present}>
            Present
          </Button>
          <Button icon={Maximize} onClick={full}>
            Fullscreen
          </Button>
        </div>
      )}
    </div>
  );
}

export function Winners({ db, presentation, mute }) {
  const { record: r, shown: target, previous, revealAt } = db.result;
  const [clockNow, tick] = useState(Date.now);
  useEffect(() => {
    if (r.game === "wheel") return;
    let timer;
    function syncReveal() {
      const now = Date.now();
      if (now < revealAt) timer = setTimeout(syncReveal, revealAt - now + 5);
      else tick(now);
    }
    syncReveal();
    return () => clearTimeout(timer);
  }, [revealAt, r.game]);
  const rolling = r.game !== "wheel" && clockNow < revealAt;
  const shown = rolling ? previous : target;
  const canvas = useRef(),
    list = useRef(),
    last = useRef(0);
  useEffect(() => {
    const el = list.current;
    if (shown === last.current + 1) el.scrollTop = el.scrollHeight;
    else el.scrollTop = 0;
    last.current = shown;
    if (
      !presentation ||
      shown !== r.count ||
      el.scrollHeight <= el.clientHeight
    )
      return;
    let delay = 0;
    const timer = setInterval(() => {
      if (document.hidden || delay++ < 2) return;
      el.scrollTop =
        el.scrollTop >= el.scrollHeight - el.clientHeight - 2
          ? 0
          : el.scrollTop +
            Math.max(
              1,
              Math.floor(el.clientHeight / el.firstChild.offsetHeight) - 1,
            ) *
              el.firstChild.offsetHeight;
    }, 2200);
    return () => clearInterval(timer);
  }, [shown, r.count, presentation]);
  useEffect(() => {
    if (!db.settings.confetti || rolling) return;
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    const el = canvas.current;
    let stop;
    function sync() {
      stop?.();
      el.getContext("2d").clearRect(0, 0, el.width, el.height);
      stop = pref.matches ? null : celebrate(el);
    }
    sync();
    pref.addEventListener("change", sync);
    return () => {
      stop?.();
      pref.removeEventListener("change", sync);
    };
  }, [r.id, rolling, db.settings.confetti]);
  function show(n) {
    change((d) => {
      if (
        d.result?.record.id !== r.id ||
        d.result.revealAt > Date.now() ||
        d.result.shown === n
      )
        return false;
      Object.assign(d.result, {
        previous: n > d.result.shown ? d.result.shown : 0,
        shown: n,
        revealAt: Date.now() + 1180,
      });
    }, true);
  }
  async function exit(page) {
    if (document.fullscreenElement) await document.exitFullscreen();
    if (
      await change((d) => {
        if (d.result?.record.id === r.id) d.result = null;
      }, true)
    )
      go(page);
  }
  return (
    <div
      className={
        presentation && r.game === "wheel"
          ? "celebration wheel-project"
          : "celebration"
      }
    >
      <div className="spotlights" aria-hidden="true" />
      <Snow />
      <Stars />
      <canvas ref={canvas} />
      <img src="/trophy.webp" className="cup" alt="" />
      <h1>
        {rolling ? "Get ready…" : r.demo ? "Demo Winners" : "Congratulations!"}
      </h1>
      <div
        ref={list}
        className={"results " + (shown === 1 ? "solo" : "")}
        key={shown === 1 ? "first" : "list"}
      >
        {r.winners.slice(0, shown).map((w) => (
          <div key={w.place} className="winner">
            <strong>{place(w.place)}</strong>
            {r.game === "wheel" ? (
              <Trophy className="wheel-medal" />
            ) : (
              <Duck p={w} />
            )}
            <h2 className="grow">
              {w.name}
              {w.shortId && " · " + w.shortId}
            </h2>
          </div>
        ))}
      </div>
      {!presentation && (
        <div className="row controls">
          {r.game !== "wheel" && r.count > 1 && (
            <>
              <Button
                disabled={rolling}
                onClick={() => show(shown === r.count ? 1 : shown + 1)}
              >
                {shown === r.count ? "Reveal one by one" : "Reveal next"}
              </Button>
              <Button
                disabled={rolling || shown === r.count}
                onClick={() => show(r.count)}
              >
                Show all winners
              </Button>
            </>
          )}
          <Button icon={db.mute ? VolumeX : Volume2} onClick={mute}>
            {db.mute ? "Unmute" : "Mute"}
          </Button>
          <LiveLevels db={db} />
          <Button icon={Copy} onClick={() => results([r], true)}>
            Copy winner list
          </Button>
          <Button icon={Download} onClick={() => results([r])}>
            Export results
          </Button>
          <Button onClick={() => exit("dashboard")}>Dashboard</Button>
          <Button
            className="gold"
            icon={ArrowRight}
            onClick={() => exit(r.game)}
          >
            {r.game === "wheel" ? "New Wheel Draw" : "Start Next Race"}
          </Button>
        </div>
      )}
    </div>
  );
}

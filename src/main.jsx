import React, {
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  useState,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  FerrisWheel,
  Flag,
  Users,
  History,
  Settings,
  Monitor,
  Maximize,
  Menu,
  X,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "./style.css";
import "./party.css";
import { WheelStage, WheelStandby } from "./Wheel";
import { Button, go } from "./ui";
import Dashboard, { Standby } from "./Dashboard";
import { EventFooter, FestivalFrame } from "./Festival";
import { get, load, change, subscribe, report } from "./store";
import { start, plan, advanceSpin } from "./model";
import { unlock, sync, prepare, stopPreview } from "./audio";

const page = (loader, key) =>
  lazy(() => loader().then((m) => ({ default: m[key] })));
const manage = () => import("./Manage"),
  admin = () => import("./Admin");
const live = () => import("./Live");
const Race = page(live, "Race"),
  Winners = page(live, "Winners");
const pages = {
  dashboard: ["Dashboard", LayoutDashboard, Dashboard],
  race: ["Duck Race", Flag, lazy(() => import("./Setup"))],
  wheel: ["Wheel of Names", FerrisWheel, lazy(() => import("./Setup"))],
  participants: ["Participants", Users, page(manage, "Participants")],
  history: ["Winner History", History, page(admin, "History")],
  settings: ["Settings", Settings, page(admin, "Settings")],
};
function present() {
  const { availWidth, availHeight, availLeft, availTop } = window.screen;
  const pop = window.open(
    location.pathname + "#presentation",
    "kkc-projector",
    `popup,fullscreen,left=${availLeft ?? 0},top=${availTop ?? 0},width=${availWidth},height=${availHeight}`,
  );
  if (!pop) report("Allow pop-ups to open the presentation window.");
  else {
    pop.focus();
    // An existing named window may stay mounted when Present is pressed again.
    pop.postMessage("kkc-present", location.origin);
  }
}
function full() {
  if (!document.fullscreenEnabled)
    return report(
      "This browser does not allow fullscreen. Use the browser fullscreen shortcut.",
    );
  const op = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  op.catch(report);
}
function PresentationFullscreen() {
  const [prompt, setPrompt] = useState(false);
  useEffect(() => {
    let pending = false,
      disposed = false;
    const active = () =>
      document.fullscreenElement ||
      matchMedia("(display-mode: fullscreen)").matches;
    function changed() {
      // Respect a deliberate exit, including Escape, until the next Present.
      setPrompt(false);
    }
    async function enter() {
      if (pending || active() || !document.fullscreenEnabled) return;
      pending = true;
      try {
        // New popups usually have no transient user activation. Avoid a
        // rejected request when the browser can tell us that in advance.
        if (!navigator.userActivation?.isActive) {
          const permission = await navigator.permissions
            ?.query({ name: "fullscreen", allowWithoutGesture: true })
            .catch(() => null);
          if (disposed || active()) return;
          if (permission?.state === "denied") {
            setPrompt(true);
            return;
          }
        }
        await document.documentElement.requestFullscreen();
      } catch {
        if (!disposed && !active()) setPrompt(true);
      } finally {
        pending = false;
      }
    }
    function reopen(event) {
      if (
        event.origin === location.origin &&
        event.source === window.opener &&
        event.data === "kkc-present"
      )
        enter();
    }
    document.addEventListener("fullscreenchange", changed);
    window.addEventListener("message", reopen);
    enter();
    return () => {
      disposed = true;
      document.removeEventListener("fullscreenchange", changed);
      window.removeEventListener("message", reopen);
    };
  }, []);
  // Register the fallback before the browser paints the click prompt.
  useLayoutEffect(() => {
    if (!prompt) return;
    function activate(event) {
      if (!event.target.closest("button,a") && !document.fullscreenElement)
        full();
    }
    document.addEventListener("click", activate);
    return () => document.removeEventListener("click", activate);
  }, [prompt]);
  return (
    <Button
      className={"projectToggle" + (prompt ? " awaiting" : "")}
      aria-label="Toggle fullscreen"
      icon={Maximize}
      onClick={full}
    >
      {prompt && "Click anywhere for fullscreen"}
    </Button>
  );
}
let starting = false;
async function begin(demo = false, game = "race") {
  if (starting || !get()) return;
  const active = get().active;
  if (game === "wheel" && active?.game === "wheel") {
    if (active.landed && active.dismissed && !active.auto) {
      unlock();
      await change((d) => advanceSpin(d, active, true), true);
    }
    return;
  }
  stopPreview();
  unlock();
  const { c, error } = plan(get(), game);
  if (!demo && error) return report(error);
  if (game !== "wheel" && !demo && c.fullscreen && !document.fullscreenElement)
    full();
  starting = true;
  try {
    await Promise.all([
      prepare(get(), game),
      game === "race" ? live() : import("./Setup"),
    ]);
    await change((d) => start(d, demo, Date.now(), game));
  } catch (error) {
    report(
      "Unable to prepare the game. Check the offline cache and reload before starting.",
    );
    console.error(error);
  } finally {
    starting = false;
  }
}
function pause() {
  change((d) => {
    const a = d.active;
    if (!a || a.game !== "race") return false;
    if (a.paused) {
      a.started += Date.now() - a.paused;
      a.paused = null;
    } else {
      if (Date.now() >= a.started + 3000 + a.duration * 1000) return false;
      a.paused = Date.now();
    }
  }, true);
}
const mute = () =>
  change((d) => {
    d.mute = !d.mute;
  }, true);

function App() {
  const db = useSyncExternalStore(subscribe, get);
  const [route, navigate] = useState(location.hash.slice(1)),
    [menu, open] = useState(false),
    [message, notice] = useState("");
  const presentation = route === "presentation";
  const wheelOpen =
    db?.active?.game === "wheel" || db?.result?.record.game === "wheel";
  const embedded = wheelOpen && !presentation;
  const key = embedded
      ? "wheel"
      : Object.hasOwn(pages, route)
        ? route
        : "dashboard",
    Page = pages[key][2];
  useEffect(() => {
    let timeout;
    function notify(e) {
      notice(e.detail);
      clearTimeout(timeout);
      timeout = setTimeout(() => notice(""), 4400);
    }
    function hash() {
      navigate(location.hash.slice(1));
      open(false);
      window.scrollTo(0, 0);
    }
    function onKey(e) {
      if (e.isComposing || e.target.closest("dialog")) return;
      if (
        e.ctrlKey &&
        e.key === "Enter" &&
        !e.altKey &&
        !e.metaKey &&
        location.hash === "#wheel"
      ) {
        e.preventDefault();
        const data = get();
        if (
          !e.repeat &&
          data &&
          !data.result &&
          (!data.active || data.active.game === "wheel")
        )
          begin(false, "wheel");
        return;
      }
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target.closest("input,textarea,select,dialog")
      )
        return;
      const db = get(),
        p = location.hash === "#presentation";
      if (e.key === "Escape" && p) {
        if (window.opener) window.close();
        else go("dashboard");
        return;
      }
      if (
        !db ||
        (!p &&
          !db.active &&
          !db.result &&
          !["#race", "#wheel"].includes(location.hash))
      )
        return;
      if (e.key.toLowerCase() === "f") full();
      // The presentation has no authority to change the draw or the mixer.
      if (p) return;
      if (e.key.toLowerCase() === "m") {
        unlock();
        mute();
      }
      if (
        e.code === "Space" &&
        !db.result &&
        !e.target.closest("summary,a,button")
      ) {
        if (db.active?.game === "wheel") {
          if (db.active.dismissed) {
            e.preventDefault();
            begin(false, "wheel");
          }
          return;
        }
        e.preventDefault();
        unlock();
        if (db.active) pause();
        else begin(false, location.hash === "#wheel" ? "wheel" : "race");
      }
    }
    function audio() {
      if (location.hash !== "#presentation") {
        unlock();
      }
    }
    function visibility() {
      document.documentElement.toggleAttribute("data-hidden", document.hidden);
    }
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("notice", notify);
    window.addEventListener("hashchange", hash);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", audio);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("notice", notify);
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", audio);
      clearTimeout(timeout);
    };
  }, []);
  useEffect(() => {
    if (db) {
      document.title =
        "KKC Christmas Party" +
        (key !== "dashboard" && !presentation ? " – " + pages[key][0] : "");
      // This effect also covers directly switching an existing organizer tab
      // into or out of presentation mode without an IndexedDB change.
      sync(db);
    }
  }, [!!db, presentation, key]);
  const stage = ["race", "wheel"].includes(key) ? key : "dashboard";
  useEffect(() => {
    if (!db || presentation || db.active || db.result || db.stage === stage)
      return;
    change((d) => {
      if (d.active || d.result || d.stage === stage) return false;
      d.stage = stage;
    }, true);
  }, [stage, presentation, !!db, !!db?.active, !!db?.result]);
  if (!db) return <div className="empty">{message || "Opening raffle…"}</div>;
  const props = {
    db,
    begin,
    full,
    present,
    presentation,
    pause,
    mute,
    game: key,
  };
  return (
    <div data-theme={db.settings.theme}>
      {wheelOpen &&
      presentation &&
      (db.active || (db.result?.lastSpin && !db.result.lastSpin.dismissed)) ? (
        <WheelStage {...props} />
      ) : db.active?.game === "race" ? (
        <Race {...props} />
      ) : db.result && !embedded ? (
        <Winners {...props} />
      ) : presentation && db.stage === "wheel" ? (
        <WheelStandby db={db} />
      ) : presentation ? (
        <Standby db={db} />
      ) : (
        <>
          <FestivalFrame />
          <header>
            <div className="shell top">
              <a href="#dashboard" className="brand" inert={embedded}>
                <span className="crest">
                  <img alt="" src={db.settings.logo || "/navidad/kkc.svg"} />
                </span>
                <span>KKC Christmas Party</span>
              </a>
              <nav inert={embedded} className={menu ? "expanded" : ""}>
                {Object.entries(pages).map(([id, [label, Icon]]) => (
                  <a
                    href={"#" + id}
                    key={id}
                    className={id === key ? "active" : ""}
                    aria-current={id === key ? "page" : undefined}
                    onClick={() => open(false)}
                  >
                    <Icon size={18} />
                    {label}
                  </a>
                ))}
              </nav>
              <Button
                icon={Monitor}
                className="primary present"
                onClick={present}
              >
                Present
              </Button>
              <Button
                icon={menu ? X : Menu}
                className="mobile"
                aria-label="Navigation"
                aria-expanded={menu}
                onClick={() => open(!menu)}
              />
            </div>
          </header>
          <main className="shell">
            <Suspense fallback={<p className="text-amber-100">Loading…</p>}>
              <Page {...props} />
              <EventFooter />
            </Suspense>
          </main>
        </>
      )}
      {presentation && <PresentationFullscreen />}
      {message && (
        <div role="status" className="notice">
          {message}
        </div>
      )}
    </div>
  );
}
class Boundary extends React.Component {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="empty">
        <h2>Unable to display the raffle</h2>
        <p>
          Check the connection or offline cache and reload to recover the saved
          draw. Keep this browser’s site data.
        </p>
        <Button onClick={() => location.reload()}>Reload</Button>
      </div>
    ) : (
      this.props.children
    );
  }
}
// Schedule the audio graph before a large dial is painted.
subscribe(() => sync(get()));
createRoot(document.getElementById("root")).render(
  <Boundary>
    <Suspense
      fallback={
        <p role="status" className="empty">
          Opening game…
        </p>
      }
    >
      <App />
    </Suspense>
  </Boundary>,
);
load().catch(() => {
  document.getElementById("root").textContent =
    "Cannot open this event. Check browser storage and reload. Your saved data has been left intact.";
});
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .catch(() =>
      report("Offline cache unavailable. Stay connected and reload."),
    );

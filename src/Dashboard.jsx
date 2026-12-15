import {
  Users,
  UserCheck,
  Monitor,
  Trophy,
  Flag,
  ChevronRight,
  Play,
  Settings,
  History,
  ArrowRight,
  Zap,
  CirclePlay,
} from "lucide-react";
import { Button, Empty, go } from "./ui";
import { defaults, eligibility, place, games } from "./model";
import { EventBanner, EventPoster, Stars } from "./Festival";
import { Wheel } from "./Wheel";
export function Standby({ db }) {
  const { logo } = db.settings;
  const name = db.settings.name.trim() || defaults.name;
  if (db.stage !== "race") return <EventPoster logo={logo} />;
  return (
    <div className="standby">
      <div className="race-intro">
        <Stars />
        <img src={logo || "/navidad/kkc.svg"} alt="" />
        <p>{name}</p>
        <h1>{games.race}</h1>
        <p>Get ready to play!</p>
      </div>
    </div>
  );
}
function Games({ db, begin }) {
  return (
    <section className="game-picker">
      <div className="overview">
        <h2>Choose a Game</h2>
      </div>
      <div className="games">
        {Object.entries(games).map(([key, name]) => {
          const spin = key === "wheel";
          return (
            <article key={key} className={"game-card " + key}>
              {spin && (
                <div className="game-art">
                  <Wheel small logo={db.settings.logo} />
                </div>
              )}
              <div className="game-info">
                <h3>{name}</h3>
                <p>
                  {spin
                    ? "Spin the festive wheel to pick a name."
                    : "Cheer your duck across the finish line."}
                </p>
                <div className="row">
                  <Button className="gold" onClick={() => go(key)}>
                    <Play size={16} fill="currentColor" />
                    {spin ? "Spin the Wheel" : "Start Race"}
                  </Button>
                  <Button
                    className="glass"
                    icon={CirclePlay}
                    onClick={() => begin(true, key)}
                  >
                    {spin ? "Demo Spin" : "Demo Race"}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
export default function Dashboard({ db, begin, present }) {
  const name = db.settings.name.trim() || defaults.name;
  const races = db.history.filter((r) => !db.voids[r.number]);
  const total = races.reduce((n, r) => n + r.count, 0);
  const recent = races
    .slice(0, 4)
    .flatMap((r) =>
      r.winners
        .slice(0, 4)
        .map((w) => ({ ...w, number: r.number, game: r.game })),
    )
    .slice(0, 4);
  const race = eligibility(db, "race"),
    wheel = eligibility(db, "wheel");
  let ducks = 0,
    spins = 0,
    eligible = 0,
    enabled = 0;
  for (const p of db.people) {
    if (!p.enabled) continue;
    enabled++;
    const canRace = race(p) === "Eligible",
      canSpin = wheel(p) === "Eligible";
    if (canRace) ducks++;
    if (canSpin) spins++;
    if (canRace || canSpin) eligible++;
  }
  const stats = [
    [
      Users,
      "amber",
      "Total Participants",
      db.people.length,
      enabled + " enabled",
    ],
    [
      UserCheck,
      "rose",
      "Eligible Participants",
      eligible,
      db.settings.exclude && db.settings.sameGame
        ? ducks + " race · " + spins + " wheel"
        : db.people.length - eligible + " excluded",
    ],
    [Trophy, "honey", "Total Winners", total, "Across both games"],
    [
      Flag,
      "lilac",
      "Completed Draws",
      races.length,
      races.length
        ? "Last draw at " +
          new Date(races[0].date).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "No draws yet",
    ],
  ];
  return (
    <>
      <EventBanner />
      <h1 className={name === defaults.name ? "sr-only" : "event-name"}>
        {name}
      </h1>
      <Games db={db} begin={begin} />
      <div className="overview">
        <h2>Event Overview</h2>
      </div>
      <div className="stats">
        {stats.map(([Icon, color, label, n, sub]) => (
          <div key={label} className="panel stat">
            <span className={"ico " + color}>
              <Icon size={25} />
            </span>
            <div>
              <b>{label}</b>
              <strong>{n}</strong>
              <small>{sub}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="homegrid">
        <section className="panel">
          <h2>
            <Zap color="#df9b04" size={22} fill="#ffc73d" />
            Quick Actions
          </h2>
          {[
            [Users, "amber", "Manage Participants", "participants"],
            [Monitor, "rose", "Open Presentation", "present"],
            [History, "lilac", "Winner History", "history"],
            [Settings, "slate", "Settings", "settings"],
          ].map(([Icon, color, label, page]) => (
            <button
              key={page}
              className="action"
              onClick={page === "present" ? present : () => go(page)}
            >
              <span className={"ico " + color}>
                <Icon size={19} />
              </span>
              {label}
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
        <section className="panel">
          <div className="row spread">
            <h2>
              <Trophy color="#da920a" fill="#ffcd48" size={22} />
              Recent Winners
            </h2>
            <button className="link" onClick={() => go("history")}>
              View history <ArrowRight size={15} />
            </button>
          </div>
          {recent.length ? (
            recent.map((w, i) => (
              <div key={i} className="action">
                <b>{place(w.place)}</b>
                <span>{w.name}</span>
                <small className="ml-auto">
                  {games[w.game]} · Draw {w.number}
                </small>
              </div>
            ))
          ) : (
            <Empty title="No winners yet">
              Winners will appear here after your first draw.
            </Empty>
          )}
        </section>
      </div>
    </>
  );
}

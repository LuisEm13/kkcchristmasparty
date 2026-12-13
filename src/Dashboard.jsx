import React from "react";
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
  CloudCheck,
  Star,
  Zap,
  CirclePlay,
} from "lucide-react";
import { Button, Empty, go } from "./ui";
import { eligibility, place, games, plan } from "./model";
import { Snow, Stars } from "./Festival";
import { Wheel } from "./Wheel";
export function Banner({ db, present }) {
  const stage = present ? db.stage : "dashboard";
  const wheel = stage === "wheel";
  const ready = stage === "wheel" || stage === "race";
  return (
    <div className={"hero party-hero " + stage}>
      <Snow />
      <Stars />
      <div aria-hidden="true" className="hero-lights" />
      <div className="heroText">
        <div className="eyebrow">
          <Star fill="currentColor" size={15} />
          {ready
            ? db.settings.name
            : (db.settings.name !== "KKC Christmas Party" &&
                db.settings.name) ||
              "Duck Race  •  Wheel of Names"}
          <Star fill="currentColor" size={15} />
        </div>
        <h1>{ready ? games[stage] : "KKC Christmas Party"}</h1>
        <p>{ready ? "Get ready to play!" : "Let the Christmas fun begin!"}</p>
      </div>
      {stage !== "race" && (
        <div className="hero-wheel">
          <Wheel
            small={!wheel}
            entries={wheel ? plan(db, "wheel").entrants : undefined}
            logo={db.settings.logo}
          />
        </div>
      )}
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
              <div className="game-art">
                {spin && <Wheel small logo={db.settings.logo} />}
              </div>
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
  const ducks = db.people.filter((p) => race(p) === "Eligible").length;
  const spins = db.people.filter((p) => wheel(p) === "Eligible").length;
  const eligible = db.people.filter(
    (p) => race(p) === "Eligible" || wheel(p) === "Eligible",
  ).length;
  const stats = [
    [
      Users,
      "mint",
      "Total Participants",
      db.people.length,
      db.people.filter((p) => p.enabled).length + " enabled",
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
      <Banner db={db} />
      <Games db={db} begin={begin} />
      <div className="row spread overview">
        <h2>Event Overview</h2>
        <small className="row">
          <CloudCheck size={17} />
          Saved locally
        </small>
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
            [Users, "mint", "Manage Participants", "participants"],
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

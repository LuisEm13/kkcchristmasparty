import { useMemo, useState } from "react";
import { Field, Button, Toggle, Title, go, SearchBox, Exclusion } from "./ui";
import { change, report } from "./store";
import { plan, shuffleWheel, canShuffleWheel } from "./model";
import { wheelEntries } from "./spin";
import { Play, Users, Flag, Monitor, Shuffle, FerrisWheel } from "lucide-react";

import { Wheel, WheelStage } from "./Wheel";
import { LiveLevels } from "./Levels";

function Presets({ label, options, value, set, unit = "" }) {
  return (
    <div>
      <b>{label}</b>
      <div className="row mt-2">
        {options.map((x) => (
          <Button
            className={+value === x ? "primary" : ""}
            key={x}
            onClick={() => set(x)}
          >
            {x}
            {unit}
          </Button>
        ))}
        <Field
          className="custom"
          type="number"
          aria-label={label}
          placeholder="Custom"
          value={value}
          min={1}
          onChange={(e) => set(e.target.value)}
        />
      </div>
    </div>
  );
}
export default function Setup({ db, begin, present, mute, game }) {
  const wheel = game === "wheel";
  const { c, eligible, entrants, error } = useMemo(
    () => plan(db, game),
    [db, game],
  );
  const spin =
    wheel &&
    (db.active ??
      (db.result?.lastSpin?.dismissed ? null : db.result?.lastSpin));
  const summary = wheel && !spin && db.result?.record;
  const locked = !!(spin || summary);
  const ready = spin
    ? spin.landed && spin.dismissed && !spin.auto
    : !summary && !error;
  const done = spin ? spin.index + Number(spin.landed) : 0;
  const roster = useMemo(
    () => (spin ? wheelEntries(spin) : eligible),
    [spin, eligible],
  );
  const omitted = useMemo(() => new Set(c.omit), [c.omit]);
  const winners = summary
    ? summary.winners
    : spin
      ? spin.order.slice(0, done)
      : [];
  const [q, search] = useState(""),
    [expanded, toggle] = useState(false);
  const patch = (k, v) =>
    change((d) => {
      d[wheel ? "wheel" : "config"][k] = v;
    });
  const needle = q.trim().toLowerCase();
  const list = needle
    ? roster.filter((p) => p.name.toLowerCase().includes(needle))
    : roster;
  function selectEntry(id, checked) {
    change((d) => {
      const cfg = wheel ? d.wheel : d.config;
      const omitted = new Set(cfg.omit);
      if (checked) omitted.delete(id);
      else omitted.add(id);
      cfg.omit = [...omitted];
    });
  }
  return (
    <>
      <Title
        sub={
          spin
            ? done +
              " of " +
              spin.count +
              (spin.count === 1 ? " winner · " : " winners · ") +
              (ready
                ? "Click the wheel to continue."
                : spin.landed
                  ? "Winner announced"
                  : "Spinning…")
            : wheel
              ? "Click the wheel to spin or press Ctrl + Enter."
              : "Choose how many ducks win and how long they race."
        }
        actions={
          <Button className="gold" icon={Monitor} onClick={present}>
            Open presentation
          </Button>
        }
      >
        {wheel ? "Wheel of Names" : "Duck Race"}
      </Title>
      <div
        className={
          wheel ? "columns wheel-setup" + (spin ? " spinning" : "") : "columns"
        }
      >
        {wheel ? (
          <section className="preview-wheel">
            {spin ? (
              <WheelStage db={db} begin={begin} />
            ) : (
              <button
                className="spin-target"
                aria-label="Click to spin"
                disabled={!ready}
                onClick={() => begin(false, game)}
              >
                <Wheel entries={entrants} logo={db.settings.logo} />
              </button>
            )}
          </section>
        ) : (
          <section className="panel padded stack">
            <h2 className="panel-heading">
              <Flag />
              Race setup
            </h2>
            <label>
              Race title <span className="optional">(optional)</span>
              <Field
                value={c.title}
                placeholder={"Draw " + (db.history.length + 1)}
                onChange={(e) => patch("title", e.target.value)}
              />
            </label>
            <Presets
              label="Number of winners"
              options={[1, 3, 5, 10, 20]}
              value={c.count}
              set={(v) => patch("count", v)}
            />
            <Presets
              label="Race duration (seconds)"
              options={[15, 30, 60, 90, 120, 180]}
              unit="s"
              value={c.duration}
              set={(v) => patch("duration", v)}
            />
          </section>
        )}
        <section className="panel padded stack">
          {wheel && (
            <>
              <h2 className="panel-heading">
                <FerrisWheel />
                Wheel setup
              </h2>
              <fieldset disabled={locked}>
                <Presets
                  label="Number of winners"
                  options={[1, 3, 5, 10, 20]}
                  value={spin ? spin.count : c.count}
                  set={(v) => patch("count", v)}
                />
              </fieldset>
              <div className="row">
                <Button
                  icon={Shuffle}
                  disabled={!canShuffleWheel(db, entrants.length)}
                  title="Randomize the order of selected names on the wheel"
                  onClick={async () => {
                    if (await change(shuffleWheel, true))
                      report("Wheel shuffled.");
                  }}
                >
                  Shuffle
                </Button>
                <Button
                  className="primary big grow"
                  icon={Play}
                  disabled={!ready}
                  onClick={() => begin(false, game)}
                >
                  Spin
                </Button>
              </div>
              {!locked && error && <p className="error">{error}</p>}
              {winners.length > 0 && (
                <div className="spin-summary">
                  <div className="row spread">
                    <b>
                      Winners · {winners.length}/
                      {spin ? spin.count : summary.count}
                    </b>
                    {summary && (
                      <Button
                        onClick={() =>
                          change((d) => {
                            if (d.result?.record.id !== summary.id)
                              return false;
                            d.result = null;
                          }, true)
                        }
                      >
                        Close
                      </Button>
                    )}
                  </div>
                  <ol>
                    {winners.map((p, i) => (
                      <li key={i}>
                        {i + 1}. {p.name}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <fieldset disabled={locked}>
                <Toggle
                  label="Automatically spin again"
                  value={spin ? spin.auto : c.auto}
                  onChange={(v) => patch("auto", v)}
                />
              </fieldset>
            </>
          )}
          <fieldset className="stack" disabled={locked}>
            <div className={wheel ? "row spread" : "panel-heading row spread"}>
              <h2>
                <Users />
                Participants
              </h2>
              <button className="link" onClick={() => go("participants")}>
                Manage participants
              </button>
            </div>
            <Exclusion db={db} />
            <details
              open={wheel || undefined}
              onToggle={(e) => toggle(e.target.open)}
            >
              <summary>
                {spin ? roster.length : entrants.length} of {roster.length}{" "}
                eligible {wheel ? "participants" : "ducks"} selected
              </summary>
              <div className="stack py-3">
                <SearchBox
                  value={q}
                  onChange={search}
                  placeholder={
                    wheel ? "Find eligible participants" : "Find eligible ducks"
                  }
                />
                <div className="row">
                  <Button onClick={() => patch("omit", [])}>Select all</Button>
                  <Button
                    onClick={() =>
                      patch(
                        "omit",
                        eligible.map((p) => p.id),
                      )
                    }
                  >
                    Clear selection
                  </Button>
                </div>
                <div
                  className={
                    wheel
                      ? "wheel-roster overflow-auto"
                      : "max-h-48 overflow-auto"
                  }
                >
                  {(wheel || expanded) &&
                    list.map((p) => (
                      <label className="row py-1" key={p.id}>
                        <input
                          type="checkbox"
                          checked={!!spin || !omitted.has(p.id)}
                          onChange={(e) => selectEntry(p.id, e.target.checked)}
                        />
                        {p.name} <small>#{p.id.slice(0, 8)}</small>
                      </label>
                    ))}
                </div>
              </div>
            </details>
          </fieldset>

          <hr />
          <h2>
            <Monitor />
            Presentation
          </h2>
          {locked ? (
            <div className="row">
              <Button onClick={mute}>{db.mute ? "Unmute" : "Mute"}</Button>
              <LiveLevels db={db} />
            </div>
          ) : (
            <>
              {db.mute && (
                <button className="link" onClick={mute}>
                  All audio is muted · Unmute
                </button>
              )}
              {Object.entries({
                music: "Background music",
                sfx: "Sound effects",
                ...(!wheel && { fullscreen: "Fullscreen on start" }),
              }).map(([k, label]) => (
                <Toggle
                  key={k}
                  label={label}
                  value={c[k]}
                  onChange={(v) => patch(k, v)}
                />
              ))}
              {!wheel && error && <p className="error">{error}</p>}
              {!wheel && (
                <Button
                  icon={Play}
                  className="primary big"
                  disabled={!!error}
                  onClick={() => begin(false, game)}
                >
                  Start Race
                </Button>
              )}
              <Button onClick={() => begin(true, game)}>
                {wheel ? "Demo Spin" : "Demo Race · 8 sample ducks"}
              </Button>
            </>
          )}
        </section>
      </div>
    </>
  );
}

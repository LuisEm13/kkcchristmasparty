import React, { useState, useEffect } from "react";
import {
  Palette,
  Flag,
  SlidersHorizontal,
  Database,
  Download,
  Printer,
  Copy,
  Upload,
  Monitor,
} from "lucide-react";
import {
  Field,
  Button,
  Empty,
  Select,
  Title,
  Toggle,
  Exclusion,
  Photo,
  SearchBox,
  download,
  results,
} from "./ui";
import { initial, games, voidRace, place, whole, raceLabel } from "./model";
import { readBackup } from "./migrate";
import { change, report } from "./store";
import { Levels } from "./Levels";
import { AudioSettings } from "./AudioSettings";
import { backup, restoreFiles } from "./library";
import { stopPreview } from "./audio";

export function History({ db }) {
  const [q, search] = useState(""),
    [filter, set] = useState("Completed"),
    [game, setGame] = useState("All Games");
  const records = db.history.filter(
    (r) =>
      (game === "All Games" || games[r.game] === game) &&
      !!db.voids[r.number] === (filter === "Voided") &&
      [raceLabel(r), ...r.winners.map((w) => w.name)]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <Title
        actions={
          <>
            <Button icon={Printer} onClick={() => print()}>
              Print
            </Button>
            <Button
              disabled={!records.length}
              icon={Copy}
              onClick={() => results(records, true)}
            >
              Copy
            </Button>
            <Button
              className="primary"
              icon={Download}
              disabled={!records.length}
              onClick={() => results(records)}
            >
              Export CSV
            </Button>
          </>
        }
      >
        Winner History
      </Title>
      <div className="row mb-5 noprint">
        <SearchBox
          placeholder="Search winners or draws"
          value={q}
          onChange={search}
        />
        <Select
          label="Game"
          value={game}
          onChange={setGame}
          options={["All Games", ...Object.values(games)]}
        />
        <Select
          value={filter}
          label="Draws"
          options={["Completed", "Voided"]}
          onChange={set}
        />
      </div>
      <div className="stack">
        {!records.length && (
          <section className="panel">
            <Empty title="No results to show">
              Completed draws and their winners will appear here.
            </Empty>
          </section>
        )}
        {records.map((r) => (
          <section key={r.number} className="panel padded">
            <div className="row spread">
              <h2>{raceLabel(r)}</h2>
              <p>{new Date(r.date).toLocaleString()}</p>
            </div>
            <p>
              {r.total} {r.total === 1 ? "participant" : "participants"} ·{" "}
              {r.game === "race" ? r.duration + "s ·" : ""} {r.count}{" "}
              {r.count === 1 ? "winner" : "winners"}
            </p>
            {db.voids[r.number] && (
              <p className="error">Voided — {db.voids[r.number]}</p>
            )}
            {r.winners.map((w) => (
              <div className="action wrap" key={w.place}>
                <b>{place(w.place)}</b>
                <span>{w.name}</span>
              </div>
            ))}
            <div className="row mt-4">
              <Button onClick={() => results([r])}>Export draw</Button>
              {!db.voids[r.number] && (
                <Button
                  className="danger"
                  onClick={async () => {
                    const reason = prompt("Why are you voiding this draw?");
                    if (
                      reason?.trim() &&
                      confirm(
                        "Void " +
                          raceLabel(r) +
                          "? This draw will no longer count toward winner exclusions.",
                      )
                    ) {
                      if (await change((d) => voidRace(d, r.number, reason)))
                        report("Voided — " + reason.trim());
                    }
                  }}
                >
                  Void draw
                </Button>
              )}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

async function restore(e) {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const data = readBackup(JSON.parse(await file.text()));
    if (
      confirm(
        "Replace this event with the backup containing " +
          data.people.length +
          " participants and " +
          data.history.length +
          " draws?",
      )
    )
      await replace(data);
  } catch {
    report("Invalid KKC backup. Your event was left unchanged.");
  }
}
async function replace(data) {
  stopPreview();
  const files = await restoreFiles(data);
  if (await change((d) => Object.assign(d, data), false, files)) {
    sessionStorage.removeItem("peopleDraft");
    report("Event data updated.");
  }
}
export function Settings({ db, present, mute }) {
  const s = db.settings;
  const [cached, ready] = useState(false);
  useEffect(() => {
    if (import.meta.env.PROD && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(() => ready(true));
  }, []);
  function set(k, v) {
    change((d) => {
      d.settings[k] = v;
      if (["duration", "count", "fullscreen"].includes(k)) delete d.config[k];
      if (k === "fullscreen") delete d.wheel.fullscreen;
    });
  }
  function select(k, label, options) {
    return (
      <Select
        {...{ label, options }}
        value={s[k]}
        onChange={(v) => set(k, v)}
      />
    );
  }
  function toggle(k, label) {
    return <Toggle label={label} value={s[k]} onChange={(v) => set(k, v)} />;
  }
  return (
    <>
      <Title sub="Changes are saved on this device.">Settings</Title>
      <div className="columns">
        <section className="panel padded stack">
          <h2>
            <Palette />
            Event & appearance
          </h2>
          <label>
            Event name
            <Field
              maxLength={60}
              value={s.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </label>
          <Photo
            label="Event logo"
            value={s.logo}
            onChange={(v) => set("logo", v)}
          />
          <Photo
            label="Race background"
            value={s.background}
            onChange={(v) => set("background", v)}
          />
          {select("theme", "Christmas theme", [
            "Christmas Red",
            "Evergreen",
            "Midnight Blue",
          ])}
          {select("quality", "Animation quality", ["High", "Medium", "Low"])}
          {select("size", "Duck size", ["Small", "Medium", "Large"])}
          {toggle("names", "Show duck names")}
          {toggle("confetti", "Confetti & fireworks")}
        </section>
        <section className="panel padded stack">
          <h2>
            <Flag />
            Race defaults
          </h2>
          {["duration", "count"].map((k) => (
            <label key={k}>
              {k === "count" ? "Number of winners" : "Duration in seconds"}
              <input
                type="number"
                min={1}
                key={s[k]}
                defaultValue={s[k]}
                onBlur={(e) => {
                  if (whole(e.target.value)) set(k, +e.target.value);
                  else e.target.value = s[k];
                }}
              />
            </label>
          ))}
          <Exclusion db={db} />
          {toggle("board", "Live leaderboard")}
          {toggle("individual", "Reveal results one by one")}
          {toggle("fullscreen", "Fullscreen presentation on start")}
          <Button icon={Monitor} onClick={present}>
            Open presentation window
          </Button>
          <hr />
          <h2>
            <SlidersHorizontal />
            Audio levels
          </h2>
          <Levels settings={s} />
        </section>
      </div>
      <AudioSettings db={db} mute={mute} />
      <section className="panel padded stack mt-5">
        <h2>
          <Database />
          Data & backup
        </h2>
        <small>
          {cached
            ? "Ready for offline use"
            : import.meta.env.DEV
              ? "Offline caching is available in the production build."
              : "Waiting for the offline cache. Keep this tab online."}
        </small>
        <p>Save a backup before changing browsers or clearing site data.</p>
        <div className="row">
          <Button
            icon={Download}
            onClick={() =>
              backup(db)
                .then((json) =>
                  download("KKC-backup.json", json, "application/json"),
                )
                .catch(report)
            }
          >
            Download backup
          </Button>
          <label className="btn">
            <Upload size={18} />
            Restore JSON
            <input
              type="file"
              className="sr-only"
              accept=".json"
              onChange={restore}
            />
          </label>
          <Button
            className="danger"
            onClick={() => {
              if (
                prompt(
                  "Type RESET to permanently erase this event, all history and settings.",
                ) === "RESET"
              )
                replace(initial());
            }}
          >
            Reset all data
          </Button>
        </div>
      </section>
    </>
  );
}

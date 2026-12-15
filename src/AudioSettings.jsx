import { useEffect, useRef, useState } from "react";
import {
  Music,
  Play,
  Square,
  Volume2,
  VolumeX,
  RotateCcw,
  Upload,
} from "lucide-react";
import { Button } from "./ui";
import { report } from "./store";
import { preview, stopPreview } from "./audio";
import {
  slots,
  cues,
  musicCue,
  resetSound,
  resetLibrary,
  toggleSound,
  upload,
} from "./library";
import "./audio.css";

export function AudioSettings({ db, mute }) {
  const [playing, play] = useState(null),
    [busy, setBusy] = useState(null);
  const uploadRef = useRef();
  const [selected, select] = useState(null);
  function stop() {
    stopPreview();
    play(null);
  }
  useEffect(() => () => stopPreview(), []);
  useEffect(() => {
    if (db.mute) stop();
  }, [db.mute]);
  async function listen(key) {
    stop();
    if (playing === key) return;
    play(key);
    try {
      await preview(key, () => play(null));
    } catch (error) {
      stop();
      report(error);
    }
  }
  async function replace(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    stop();
    setBusy(selected);
    try {
      if (await upload(selected, file))
        report(cues[selected] + " saved on this device.");
    } catch (error) {
      report(error);
    } finally {
      setBusy(null);
    }
  }
  const changed = slots.some(
    (k) => db.sounds?.[k]?.muted || db.sounds?.[k]?.id,
  );
  return (
    <section className="panel padded mt-5 audio-settings">
      <div className="panel-heading row spread">
        <h2>
          <Music size={21} />
          Event sounds
        </h2>
        <div className="row">
          <Button
            icon={db.mute ? VolumeX : Volume2}
            className={db.mute ? "primary" : ""}
            onClick={mute}
          >
            {db.mute ? "Unmute all" : "Mute all"}
          </Button>
          <Button
            icon={RotateCcw}
            disabled={!!busy || !changed}
            onClick={() => {
              if (
                confirm(
                  "Remove all uploaded sounds and restore all default recordings?",
                )
              ) {
                stop();
                resetLibrary();
              }
            }}
          >
            Reset all sounds
          </Button>
        </div>
      </div>
      <p className="my-3">
        Upload MP3, WAV or OGG recordings. Music and river sounds loop. Short
        effects fade to fit their cue. Use mono or stereo files up to 16 MB and
        five minutes each.
      </p>
      {db.mute && (
        <p className="error">
          Audio is muted. Unmute all to preview recordings.
        </p>
      )}
      <input
        ref={uploadRef}
        hidden
        type="file"
        aria-label="Upload recording"
        accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg"
        onChange={replace}
      />
      {slots.map((key) => {
        const entry = db.sounds?.[key],
          muted = !!entry?.muted;
        const silent = !db.settings[musicCue(key) ? "music" : "sfx"];
        const name = cues[key],
          active = playing === key;
        return (
          <div className="sound-row" role="group" aria-label={name} key={key}>
            <Button
              icon={active ? Square : Play}
              aria-label={(active ? "Stop " : "Preview ") + name}
              title={
                silent
                  ? "Raise the volume to preview"
                  : muted
                    ? "Unmute this sound to preview"
                    : "Preview " + name
              }
              disabled={!!busy || db.mute || muted || (!active && silent)}
              className={"sound-play " + (active ? "primary" : "")}
              onClick={() => listen(key)}
            />
            <div className="sound-name">
              <b>{name}</b>
              <small>
                {busy === key
                  ? "Checking recording…"
                  : entry?.id
                    ? entry.name + " · " + entry.duration.toFixed(1) + "s"
                    : "Built-in"}
                {muted ? " · Muted" : silent ? " · Volume at zero" : ""}
              </small>
            </div>
            <div className="sound-actions">
              <Button
                icon={Upload}
                disabled={!!busy}
                onClick={() => {
                  select(key);
                  uploadRef.current.click();
                }}
              >
                {entry?.id ? "Replace" : "Upload"}
              </Button>
              <Button
                icon={muted ? VolumeX : Volume2}
                aria-pressed={muted}
                aria-label={(muted ? "Unmute " : "Mute ") + name}
                title={muted ? "Unmute" : "Mute"}
                disabled={!!busy}
                className={muted ? "danger" : ""}
                onClick={() => {
                  if (active) stop();
                  toggleSound(key);
                }}
              />
              <Button
                icon={RotateCcw}
                title="Restore built-in sound"
                aria-label={"Reset " + name}
                disabled={!!busy || (!entry?.id && !muted)}
                onClick={() => {
                  if (active) stop();
                  resetSound(key);
                }}
              />
            </div>
          </div>
        );
      })}
    </section>
  );
}

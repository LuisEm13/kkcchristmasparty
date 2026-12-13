import React, { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button, Modal } from "./ui";
import { change } from "./store";
export function Levels({ settings }) {
  return (
    <>
      {["music", "sfx"].map((key) => (
        <label key={key}>
          {key === "music" ? "Background music" : "Sound effects"} ·{" "}
          {settings[key]}%
          <input
            type="range"
            min="0"
            max="100"
            aria-label={
              key === "music" ? "Background music level" : "Sound effects level"
            }
            value={settings[key]}
            onChange={(e) => {
              const value = +e.target.value;
              change((d) => {
                d.settings[key] = value;
              }, true);
            }}
          />
        </label>
      ))}
    </>
  );
}
export function LiveLevels({ db }) {
  const [open, set] = useState(false);
  return (
    <>
      <Button icon={SlidersHorizontal} onClick={() => set(true)}>
        Levels
      </Button>
      {open && (
        <Modal title="Audio levels" close={() => set(false)}>
          <div className="stack text-[#192d2a]">
            <Levels settings={db.settings} />
            {db.mute && <p>Master audio is muted.</p>}
            <Button className="primary" onClick={() => set(false)}>
              Done
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

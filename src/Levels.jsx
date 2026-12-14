import { useState, useEffect, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button, Modal } from "./ui";
import { change } from "./store";
export function Levels({ settings }) {
  // Coalesce pointer drags into at most one cross-window write per 80 ms.
  const pending = useRef({}),
    timer = useRef();
  const [local, set] = useState({});
  function flush() {
    clearTimeout(timer.current);
    timer.current = null;
    const values = pending.current;
    pending.current = {};
    if (Object.keys(values).length)
      change((d) => {
        Object.assign(d.settings, values);
      }, true).then(() => {
        set((previous) => {
          const next = { ...previous };
          for (const k in values) if (next[k] === values[k]) delete next[k];
          return next;
        });
      });
  }
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  return (
    <>
      {["music", "sfx"].map((key) => (
        <label key={key}>
          {key === "music" ? "Background music" : "Sound effects"} ·{" "}
          {local[key] ?? settings[key]}%
          <input
            type="range"
            min="0"
            max="100"
            aria-label={
              key === "music" ? "Background music level" : "Sound effects level"
            }
            value={local[key] ?? settings[key]}
            onBlur={flush}
            onPointerUp={flush}
            onChange={(e) => {
              const value = +e.target.value;
              pending.current[key] = value;
              set((current) => ({ ...current, [key]: value }));
              timer.current ??= setTimeout(flush, 80);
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

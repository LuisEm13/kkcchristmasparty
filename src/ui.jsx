import React, { useEffect, useRef, useState } from "react";
import { X, Search, ImagePlus } from "lucide-react";
import { change, report } from "./store";
import { duckURL } from "./duck";
import { raceLabel, games } from "./model";
export const go = (page) => {
  location.hash = page;
  window.scrollTo(0, 0);
};
export function Button({ icon: Icon, children, className = "", ...props }) {
  return (
    <button className={"btn " + className} type="button" {...props}>
      {Icon && <Icon size={18} />}
      {children}
    </button>
  );
}
export function Title({ children, actions, sub }) {
  return (
    <div className="title">
      <div className="title-copy">
        <h1>{children}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="row title-actions">{actions}</div>}
    </div>
  );
}
export function Empty({ roster = false, title, children }) {
  return (
    <div className="empty">
      <div className="mascots" aria-hidden="true">
        <Duck p={{ look: 4 }} />
        {roster ? (
          <Duck p={{ look: 116 }} />
        ) : (
          <img src="/trophy.webp" alt="" />
        )}
        <Duck p={{ look: 120 }} />
      </div>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Modal({ title, children, close }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="event-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="panel-heading row spread mb-5">
        <h2>{title}</h2>
        <Button className="plain" aria-label="Close" icon={X} onClick={close} />
      </div>
      {children}
    </dialog>
  );
}
export function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="search">
      <Search size={17} />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
// Keep keystrokes synchronous while IndexedDB commits are pending.
export function Field({ value, onChange, ...props }) {
  const [local, set] = useState(null);
  useEffect(() => {
    if (local !== null && String(value) === local) set(null);
  }, [value, local]);
  return (
    <input
      {...props}
      value={local ?? value}
      onChange={(e) => {
        set(e.target.value);
        onChange(e);
      }}
      onBlur={() => set(null)}
    />
  );
}
export function Select({ label, options, value, onChange }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((x, i) => (
          <option key={i} value={x}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Exclusion({ db }) {
  const choices = [
    "Exclude across all games",
    "Exclude in the same game",
    "Allow repeat winners",
  ];
  const s = db.settings;
  return (
    <Select
      label="Previous winners"
      options={choices}
      value={choices[s.exclude ? (s.sameGame ? 1 : 0) : 2]}
      onChange={(v) =>
        change((d) => {
          d.settings.exclude = v !== choices[2];
          d.settings.sameGame = v === choices[1];
        })
      }
    />
  );
}
export function Toggle({ label, value, onChange }) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
export const Duck = React.memo(
  function Duck({ p }) {
    return (
      <img
        loading="lazy"
        decoding="async"
        className="duck"
        alt=""
        src={duckURL(p.look)}
      />
    );
  },
  (a, b) => a.p.look === b.p.look,
);
export function Photo({ label, value, onChange }) {
  async function read(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      if (
        file.size > 10 * 1024 * 1024 ||
        !/^image\/(jpeg|png|webp)$/i.test(file.type)
      )
        throw Error();
      const image = await createImageBitmap(file);
      try {
        if (image.width * image.height > 32_000_000) throw Error();
        const c = document.createElement("canvas"),
          scale = Math.min(1, 1440 / Math.max(image.width, image.height));
        c.width = Math.max(1, Math.round(image.width * scale));
        c.height = Math.max(1, Math.round(image.height * scale));
        c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
        onChange(c.toDataURL("image/webp", 0.84));
      } finally {
        image.close();
      }
    } catch {
      report("Choose a JPEG, PNG or WebP up to 10 MB and 32 megapixels.");
    }
  }
  return (
    <div className="row">
      {value && <img className="thumb" alt="" src={value} />}
      <label className="btn">
        <ImagePlus size={17} />
        {label}
        <input
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={read}
        />
      </label>
      {value && (
        <Button
          icon={X}
          aria-label="Remove image"
          onClick={() => onChange("")}
        />
      )}
    </div>
  );
}
export function useDraft(key, base) {
  const [draft, set] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key));
      if (
        typeof saved?.text === "string" &&
        (!saved.id || typeof saved.id === "string")
      )
        return saved;
    } catch {
      /* Keep editing available if session storage is unavailable. */
    }
    return base;
  });
  function update(next) {
    set(next);
    try {
      if (next === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      report("Draft too large to keep after navigation. Save before leaving.");
    }
  }
  return [draft, update];
}
export function download(filename, data, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
export function results(records, copy = false) {
  if (copy) {
    if (!navigator.clipboard)
      return report("Clipboard unavailable. Export the results as CSV.");
    return navigator.clipboard
      .writeText(
        records
          .map((r) =>
            [
              raceLabel(r),
              ...r.winners.map((w) => w.place + ". " + w.name),
            ].join("\n"),
          )
          .join("\n\n"),
      )
      .then(() => report("Winner list copied."))
      .catch(report);
  }
  const rows = [
    [
      "Draw number",
      "Draw title",
      "Game",
      "Date and time",
      "Participants",
      "Duration (seconds)",
      "Winners",
      "Place",
      "Winner",
    ],
    ...records.flatMap((r) =>
      r.winners.map((w) => [
        r.demo ? "Demo" : r.number,
        r.title || "",
        games[r.game],
        new Date(r.date).toLocaleString(),
        r.total,
        r.duration ?? "",
        r.count,
        w.place,
        w.name,
      ]),
    ),
  ];
  download(
    "KKC-winners.csv",
    "\ufeff" +
      rows
        .map((row) =>
          row
            .map(
              (s) =>
                '"' +
                String(s)
                  .replace(/^(\s*[=+@\-]|[\t\r\n])/, "'$1")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n"),
    "text/csv",
  );
}

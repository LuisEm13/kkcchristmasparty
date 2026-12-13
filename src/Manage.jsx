import React, { useState } from "react";
import { Plus, Upload, Pencil, Trash2, RotateCcw } from "lucide-react";
import { change } from "./store";
import { register, eligibility } from "./model";
import { Button, Empty, Modal, SearchBox, Title, Duck, useDraft } from "./ui";

async function namesFrom(file) {
  let rows;
  if (file.name.toLowerCase().endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    rows = await readSheet(file);
  } else {
    const { default: papa } = await import("papaparse");
    rows = papa.parse(await file.text(), { skipEmptyLines: "greedy" }).data;
  }
  const index =
    rows[0]?.findIndex((s) =>
      /^(full |participant )?name(s)?$/i.test(String(s).trim()),
    ) ?? -1;
  return rows
    .slice(index < 0 ? 0 : 1)
    .map((row) => row[Math.max(0, index)])
    .filter((v) => v != null)
    .join("\n");
}
const normalize = (s) => s.trim().replace(/\s+/g, " ").toLowerCase();
export function Participants({ db }) {
  const [q, search] = useState(""),
    [selected, select] = useState([]),
    [draft, set] = useDraft("peopleDraft", null);
  const [open, show] = useState(!!draft);
  const [game, setGame] = useState("race");
  const status = eligibility(db, game);
  const filtered = db.people.filter(
    (p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.id.includes(q),
  );
  function bulk(ids, act) {
    if (
      act === "delete" &&
      !confirm(
        "Delete " +
          ids.length +
          " participant(s)? Draw history will be retained.",
      )
    )
      return;
    const chosen = new Set(ids);
    change((d) => {
      if (act === "delete")
        d.people = d.people.filter((p) => !chosen.has(p.id));
      else
        for (const p of d.people)
          if (chosen.has(p.id)) {
            p.enabled = act !== "disable";
            if (act === "restore") p.restoredThrough = d.history.length;
          }
    }).then((ok) => ok && select([]));
  }
  function close() {
    set(null);
    show(false);
  }
  async function save(e) {
    e.preventDefault();
    const names = draft.text
      .split(/\r?\n/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (!names.length) return;
    const seen = new Set(
      db.people.filter((p) => p.id !== draft.id).map((p) => normalize(p.name)),
    );
    const duplicates = names.filter((n) => {
      const found = seen.has(normalize(n));
      seen.add(normalize(n));
      return found;
    });
    if (
      duplicates.length &&
      !confirm(
        "Duplicate names include " +
          duplicates.slice(0, 5).join(", ") +
          ". Confirm these are different people?",
      )
    )
      return;
    if (
      await change((d) => {
        if (draft.id) d.people.find((p) => p.id === draft.id).name = names[0];
        else register(d, names);
      })
    )
      close();
  }
  return (
    <>
      <Title
        sub={db.people.length + " registered"}
        actions={
          <Button
            className="primary"
            icon={Plus}
            onClick={() => {
              if (!draft) set({ text: "" });
              show(true);
            }}
          >
            {draft ? "Resume draft" : "Add Participants"}
          </Button>
        }
      >
        Participants
      </Title>
      <section className="panel padded">
        <div className="row spread">
          <SearchBox
            value={q}
            onChange={search}
            placeholder="Search names or IDs"
          />
          {db.settings.exclude && db.settings.sameGame && (
            <label>
              Eligibility for
              <select value={game} onChange={(e) => setGame(e.target.value)}>
                <option value="race">Duck Race</option>
                <option value="wheel">Wheel of Names</option>
              </select>
            </label>
          )}
          <Button
            className="danger"
            disabled={!db.people.length}
            onClick={() =>
              bulk(
                db.people.map((p) => p.id),
                "delete",
              )
            }
          >
            Clear all
          </Button>
        </div>
        {!!selected.length && (
          <div className="row my-3">
            {selected.length} selected{" "}
            {["enable", "disable", "restore", "delete"].map((action) => (
              <Button
                key={action}
                className="capitalize"
                onClick={() => bulk(selected, action)}
              >
                {action}
              </Button>
            ))}
          </div>
        )}
        {!filtered.length ? (
          <Empty
            title={q ? "No matching participants" : "No participants yet"}
            roster
          >
            Add names individually, paste a list or import CSV or Excel.
          </Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all visible"
                      checked={filtered.every((p) => selected.includes(p.id))}
                      onChange={(e) =>
                        select(
                          e.target.checked ? filtered.map((p) => p.id) : [],
                        )
                      }
                    />
                  </th>
                  <th>Participant</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        aria-label={"Select " + p.name}
                        type="checkbox"
                        checked={selected.includes(p.id)}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? [...selected, p.id]
                              : selected.filter((id) => id !== p.id),
                          )
                        }
                      />
                    </td>
                    <td>
                      <div className="row flex-nowrap">
                        <Duck p={p} />
                        <div>
                          <b>{p.name}</b>
                          <small title={p.id}>#{p.id.slice(0, 8)}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={
                          "badge " +
                          (status(p) === "Winner"
                            ? "honey"
                            : p.enabled
                              ? "mint"
                              : "rose")
                        }
                      >
                        {status(p)}
                      </span>
                    </td>
                    <td>
                      <div className="row">
                        {status(p) === "Winner" && (
                          <Button
                            icon={RotateCcw}
                            onClick={() => bulk([p.id], "restore")}
                          >
                            Restore
                          </Button>
                        )}
                        <Button
                          onClick={() =>
                            bulk([p.id], p.enabled ? "disable" : "enable")
                          }
                        >
                          {p.enabled ? "Disable" : "Enable"}
                        </Button>
                        <Button
                          aria-label="Edit participant"
                          icon={Pencil}
                          onClick={() => {
                            set({ id: p.id, text: p.name });
                            show(true);
                          }}
                        />
                        <Button
                          aria-label="Delete participant"
                          icon={Trash2}
                          onClick={() => bulk([p.id], "delete")}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {open && draft && (
        <Modal
          title={draft.id ? "Edit participant" : "Add Participants"}
          close={() => show(false)}
        >
          <form className="stack" onSubmit={save}>
            {draft.id ? (
              <label>
                Name
                <input
                  autoFocus
                  required
                  value={draft.text}
                  onChange={(e) => set({ ...draft, text: e.target.value })}
                />
              </label>
            ) : (
              <>
                <label>
                  Names · one per line
                  <textarea
                    rows="7"
                    required
                    autoFocus
                    placeholder="Paste or type names here"
                    value={draft.text}
                    onChange={(e) => set({ text: e.target.value })}
                  />
                </label>
                <label className="btn">
                  <Upload size={18} />
                  Import CSV or Excel (.xlsx)
                  <input
                    type="file"
                    className="sr-only"
                    accept=".csv,.xlsx"
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      if (!file) return;
                      e.target.value = "";
                      try {
                        const text = await namesFrom(file);
                        if (!text.trim()) throw Error();
                        set({
                          text: [draft.text, text].filter(Boolean).join("\n"),
                        });
                      } catch {
                        alert(
                          "Unable to read names. Check the file and first sheet.",
                        );
                      }
                    }}
                  />
                </label>
                <p>Use a Name column or put names in the first column.</p>
              </>
            )}
            <div className="row spread">
              <Button onClick={close}>Discard</Button>
              <Button
                className="primary"
                disabled={!draft.text.trim()}
                type="submit"
              >
                {draft.id ? "Save changes" : "Add names"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

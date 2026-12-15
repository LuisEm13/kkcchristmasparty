import { useMemo, useRef, useState } from "react";
import { Plus, Upload, Pencil, Trash2, RotateCcw } from "lucide-react";
import { change } from "./store";
import {
  cleanName,
  duplicateNames,
  nameKey,
  register,
  eligibility,
} from "./model";
import { Button, Empty, Modal, SearchBox, Title, Duck, useDraft } from "./ui";

async function namesFrom(file) {
  if (
    !/\.(csv|xlsx)$/i.test(file.name) ||
    !file.size ||
    file.size > 5 * 1024 * 1024
  )
    throw Error("Choose a CSV or XLSX file up to 5 MB.");
  let rows;
  if (file.name.toLowerCase().endsWith(".xlsx")) {
    const { readNamesSheet } = await import("./workbook");
    rows = await readNamesSheet(file);
  } else {
    const { default: papa } = await import("papaparse");
    const csv = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
    const parsed = papa.parse(csv, {
      skipEmptyLines: "greedy",
      delimitersToGuess: [",", ";", "\t"],
    });
    if (parsed.errors.some((e) => e.type !== "Delimiter"))
      throw Error("Check the quotes and columns in the CSV.");
    rows = parsed.data;
  }
  const index =
    rows[0]?.findIndex((s) =>
      /^(full |participant )?name(s)?$/i.test(String(s).trim()),
    ) ?? -1;
  return rows
    .slice(index < 0 ? 0 : 1)
    .map((row) => row[Math.max(0, index)])
    .filter((v) => v != null && String(v).trim())
    .map((v) => cleanName(String(v).replace(/[\r\n]+/g, " ")))
    .join("\n");
}
const pageSize = 50;
export function Participants({ db }) {
  const [q, search] = useState(""),
    [selected, select] = useState([]),
    [draft, set] = useDraft("peopleDraft", null);
  const [open, show] = useState(!!draft);
  const [game, setGame] = useState("race");
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [page, goPage] = useState(0);
  const [sorted, sort] = useState(false);
  const status = eligibility(db, game);
  const filtered = useMemo(() => {
    const needle = nameKey(q);
    const items = db.people.filter(
      (p) =>
        !needle ||
        nameKey(p.name).includes(needle) ||
        p.id.toLowerCase().includes(needle),
    );
    if (sorted) {
      const collator = new Intl.Collator(undefined, {
        numeric: true,
        sensitivity: "base",
      });
      items.sort((a, b) => collator.compare(a.name, b.name));
    }
    return items;
  }, [db.people, q, sorted]);
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1),
    current = Math.min(last, page),
    from = current * pageSize;
  const selectedIds = new Set(selected);
  const selectedPeople = filtered.filter((p) => selectedIds.has(p.id));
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
      if (act === "delete") {
        d.people = d.people.filter((p) => !chosen.has(p.id));
        for (const config of [d.config, d.wheel])
          config.omit = config.omit.filter((id) => !chosen.has(id));
        if (d.wheel.displayOrder)
          d.wheel.displayOrder = d.wheel.displayOrder.filter(
            (id) => !chosen.has(id),
          );
      } else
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
    if (pending.current || busy) return;
    let names;
    try {
      names = draft.text
        .split(/\r\n?|\n/)
        .filter((n) => n.trim())
        .map(cleanName);
      if (!names.length || (draft.id && names.length !== 1))
        throw Error("Enter one name per line.");
    } catch (error) {
      alert(error.message);
      return;
    }
    const duplicates = duplicateNames(db.people, names, draft.id);
    if (
      duplicates.length &&
      !confirm(
        "Duplicate names include " +
          duplicates.slice(0, 5).join(", ") +
          ". Confirm these are different people?",
      )
    )
      return;
    pending.current = true;
    setBusy(true);
    let problem;
    const saved = await change((d) => {
      const current = duplicateNames(d.people, names, draft.id);
      if (
        current.length !== duplicates.length ||
        current.some((name, i) => duplicates[i] !== name)
      ) {
        problem =
          "The roster changed in another window. Review the duplicates and try again.";
        return false;
      }
      if (draft.id) {
        const p = d.people.find((p) => p.id === draft.id);
        if (!p || (draft.original !== undefined && draft.original !== p.name)) {
          problem =
            "This participant changed in another window. Discard this edit and reopen the participant.";
          return false;
        }
        p.name = names[0];
      } else register(d, names);
    });
    pending.current = false;
    setBusy(false);
    if (saved) close();
    else
      alert(
        problem ||
          "Could not save participants. Check browser storage or finish the active draw, then retry.",
      );
  }
  return (
    <>
      <Title
        sub={db.people.length + " registered"}
        actions={
          <Button
            className="gold"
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
        <div className="panel-heading row spread">
          <SearchBox
            value={q}
            onChange={(value) => {
              search(value);
              goPage(0);
            }}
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
        {filtered.length > pageSize && (
          <div className="row spread mt-3">
            <small role="status">
              {from + 1}–{Math.min(filtered.length, from + pageSize)} of{" "}
              {filtered.length} participants
            </small>
            <div className="row">
              <Button disabled={!current} onClick={() => goPage(current - 1)}>
                Previous
              </Button>
              <Button
                disabled={current === last}
                onClick={() => goPage(current + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
        {!!selectedPeople.length && (
          <div className="row my-3">
            {selectedPeople.length} selected{" "}
            {filtered.length > pageSize ? "across pages" : ""}{" "}
            {["enable", "disable", "restore", "delete"].map((action) => (
              <Button
                key={action}
                className="capitalize"
                onClick={() =>
                  bulk(
                    selectedPeople.map((p) => p.id),
                    action,
                  )
                }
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
            <table className="roster-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all matching participants across pages"
                      checked={filtered.every((p) => selectedIds.has(p.id))}
                      onChange={(e) =>
                        select(
                          e.target.checked ? filtered.map((p) => p.id) : [],
                        )
                      }
                    />
                  </th>
                  <th aria-sort={sorted ? "ascending" : "none"}>
                    <button
                      onClick={() => {
                        sort(!sorted);
                        goPage(0);
                      }}
                      title="Switch between registration order and alphabetical order"
                    >
                      Participant {sorted ? "↑" : "↕"}
                    </button>
                  </th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(from, from + pageSize).map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        aria-label={"Select " + p.name}
                        type="checkbox"
                        checked={selectedIds.has(p.id)}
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
                              ? "amber"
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
                            if (
                              draft &&
                              !confirm(
                                "Discard your unfinished participant draft?",
                              )
                            )
                              return;
                            set({ id: p.id, text: p.name, original: p.name });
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
          close={() => {
            if (!busy) show(false);
          }}
        >
          <form onSubmit={save}>
            <fieldset className="stack" disabled={busy}>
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
                        setBusy(true);
                        try {
                          const text = await namesFrom(file);
                          if (!text.trim()) throw Error();
                          set({
                            text: [draft.text, text].filter(Boolean).join("\n"),
                          });
                        } catch (error) {
                          alert(
                            error.message?.startsWith("Choose") ||
                              error.message?.startsWith("Workbook")
                              ? error.message
                              : "Unable to read names. Check the file and first sheet.",
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    />
                  </label>
                  <p>
                    Use a Name column or put names in the first column. Import
                    CSV or XLSX up to 5 MB.
                  </p>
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
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}

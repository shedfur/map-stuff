import Milestones from "../../admin/Milestones";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { stages } from "../../lib/catalog.mjs";
import s from "../../admin/admin.module.css";
const Preview = dynamic(() => import("./map"), { ssr: false });

export default function KMLUploader({
  draft,
  project,
  component,
  layers,
  save,
  busy,
}) {
  const [row, setRow] = useState(draft ? { ...draft, _id: draft.id } : null);
  const [name, setName] = useState(draft?.name || "");
  const [status, setStatus] = useState(draft?.status || "proposed");
  const [geometry, setGeometry] = useState(draft?.geometry || null);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [parsing, setParsing] = useState(false);
  const [queue, setQueue] = useState([]);
  const input = useRef();
  const worker = useRef();
  useEffect(() => () => worker.current?.terminate(), []);
  function edit(layer) {
    worker.current?.terminate();
    setQueue([]);
    input.current.value = "";
    setParsing(false);
    setGeometry(null);
    setFilename("");
    setError("");
    setRow(layer);
    setName(layer?.name || "");
    setStatus(layer?.status || "proposed");
  }
  function advance() {
    if (!queue.length) return edit(null);
    setQueue(queue.slice(1));
    parse(queue[0]);
  }
  function parse(file) {
    worker.current?.terminate();
    setGeometry(null);
    setError("");
    if (!file) {
      setParsing(false);
      return;
    }
    setParsing(true);
    if (!row) setName(file.name.replace(/\.km[lz]$/i, ""));
    setFilename(file.name);
    const parser = new Worker(new URL("./import.worker.js", import.meta.url));
    worker.current = parser;
    function finish(result) {
      parser.terminate();
      setParsing(false);
      if (result.error) setError(result.error);
      else setGeometry(result);
    }
    parser.onmessage = (e) => finish(e.data);
    parser.onerror = () =>
      finish({ error: "Cannot parse file. Select another KML or KMZ." });
    parser.postMessage(file);
  }
  return (
    <>
      <h2>{row ? "Edit layer" : "Upload a map layer"}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save({
              ...Object.fromEntries(new FormData(e.currentTarget)),
              kind: "layer",
              project,
              component: row?.component || component,
              id: row?._id,
              name,
              status,
              filename,
              geometry,
            })
          )
            advance();
        }}
      >
        <fieldset className={s.fields} disabled={busy}>
          <label className={s.label}>
            {row ? "Replace KML / KMZ (optional)" : "KML / KMZ file"}
            <input
              ref={input}
              type="file"
              accept=".kml,.kmz"
              multiple={!row}
              required={!row}
              onChange={(e) => {
                const [first, ...rest] = Array.from(e.target.files);
                setQueue(rest);
                parse(first);
              }}
            />
          </label>
          <label className={s.label}>
            Layer name
            <input
              className={s.input}
              value={name}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className={s.label}>
            Construction status
            <select
              className={s.select}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {Object.entries(stages).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Milestones key={row?._id || filename} row={row} layer />
          {filename && (
            <small>
              {filename} · {queue.length} more in queue
            </small>
          )}
          {queue.length > 0 && (
            <button type="button" className={s.smallButton} onClick={advance}>
              Skip this file
            </button>
          )}
          {parsing && <p>Reading map data…</p>}
          {error && (
            <p role="alert" className={s.error}>
              {error}
            </p>
          )}
          {geometry && (
            <>
              <small>
                {geometry.geojson.features.length} routes ·{" "}
                {geometry.stationsGeojson.features.length} stations ·{" "}
                {geometry.skipped} skipped
              </small>
              <div style={{ height: 320 }}>
                <Preview
                  key={filename}
                  mapdata={[{ ...geometry, _id: "preview", name, status }]}
                />
              </div>
            </>
          )}
          <div className={s.tools}>
            <button
              className={s.primaryButton}
              disabled={parsing || !!error || (!row && !geometry)}
            >
              {busy ? "Saving…" : "Save draft"}
            </button>
            {row && (
              <button
                type="button"
                className={s.secondaryButton}
                onClick={() => edit(null)}
              >
                Cancel
              </button>
            )}
          </div>
        </fieldset>
      </form>
      {draft ? null : (
        <>
          <h3>Layers · {layers.length}</h3>
          {layers.map((l) => (
            <div className={s.layer} key={l._id}>
              <div>
                <strong>{l.name}</strong>
                <br />
                <small>
                  {stages[l.status]} ·{" "}
                  {l.component?.split("/").pop() || "Project"}
                </small>
              </div>
              <button
                disabled={busy}
                className={s.smallButton}
                onClick={() => edit(l)}
              >
                Edit
              </button>
              <button
                disabled={busy}
                className={s.secondaryButton}
                onClick={async () => {
                  if (
                    confirm("Draft removal of " + l.name + "?") &&
                    (await save({
                      kind: "layer",
                      project,
                      id: l._id,
                      name: l.name,
                      remove: true,
                    }))
                  )
                    edit(null);
                }}
              >
                Draft removal
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}

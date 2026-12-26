import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import s from "./admin.module.css";
const Map = dynamic(() => import("../components/map/map"), { ssr: false });
async function request(path, body, method) {
  const res = await fetch("/api/admin/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    cache: "no-store",
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}
export default function Review({ refresh, edit }) {
  const [drafts, set] = useState([]),
    [history, versions] = useState([]),
    [selected, select] = useState(null),
    [message, note] = useState(""),
    [busy, lock] = useState(false);
  async function load() {
    set(await request("drafts"));
    versions(await request("history"));
  }
  useEffect(() => {
    load().catch((e) => note(e.message));
  }, []);
  async function act(path, body, method) {
    lock(true);
    note("");
    try {
      const r = await request(path, body, method);
      if (path.startsWith("drafts?") && !method) {
        select(r);
        return;
      }
      select(null);
      if (path === "publish") await refresh();
      await load();
      note(
        path === "history"
          ? "Restored to drafts."
          : path === "publish"
            ? "Published."
            : "Discarded.",
      );
    } catch (e) {
      note(e.message);
    } finally {
      lock(false);
    }
  }
  const d = selected,
    m = d?.snapshot.metrics;
  return (
    <section className={s.panel} style={{ gridColumn: "1/-1" }}>
      <h2>Review drafts · {drafts.length}</h2>
      {message && <p role="status">{message}</p>}
      <fieldset disabled={busy} className={s.fields}>
        {drafts.map((r) => (
          <div className={s.layer} key={r._id}>
            <span>
              {r.body.kind} · {r.body.remove ? "Remove " : ""}
              {r.body.name} {r.warnings.length ? "⚠" : ""}
            </span>
            <button
              className={s.smallButton}
              onClick={() => act("drafts?id=" + r._id)}
            >
              Review
            </button>
            <button onClick={() => act("drafts?id=" + r._id, null, "DELETE")}>
              Discard
            </button>
          </div>
        ))}
        {d && (
          <div key={d.version}>
            <h3>
              {d.body.name} · {d.body.summary || "Proposed changes"}
            </h3>
            {d.changes.map(([k, a, b]) => (
              <p key={k} style={{ overflowWrap: "anywhere" }}>
                {k} · {a || "—"} → {b || "—"}
              </p>
            ))}
            {m && (
              <p>
                {m.km.toFixed(2)} mapped km · {m.count} stations ·{" "}
                {Object.keys(m.regions).join(", ")}
              </p>
            )}
            {d.snapshot.geojson && (
              <div style={{ height: 320 }}>
                <Map key={d.version} mapdata={[d.snapshot]} />
              </div>
            )}
            {d.warnings.map((w, i) => (
              <p className={s.error} key={i}>
                {w}
              </p>
            ))}
            <div className={s.tools}>
              <button
                className={s.primaryButton}
                onClick={() => {
                  if (
                    !d.warnings.length ||
                    confirm("Publish despite duplicate warning?")
                  )
                    act("publish", {
                      id: d._id,
                      version: d.version,
                      confirmDuplicate: true,
                    });
                }}
              >
                Publish {d.body.remove ? "removal" : "changes"}
              </button>
              {!d.body.remove && (
                <button onClick={() => edit(d)}>Edit draft</button>
              )}
              <button onClick={() => select(null)}>Close</button>
            </div>
          </div>
        )}
        <details>
          <summary>Version history · {history.length}</summary>
          {history.map((r) => (
            <div className={s.layer} key={r._id}>
              <span>
                {r.date.slice(0, 16).replace("T", " ")} UTC · {r.name} ·{" "}
                {r.summary}
              </span>
              {!r.removed && (
                <button
                  className={s.smallButton}
                  onClick={() => act("history", { id: r._id })}
                >
                  Restore as draft
                </button>
              )}
            </div>
          ))}
        </details>
      </fieldset>
    </section>
  );
}

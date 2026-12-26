"use client";

import { useCallback, useEffect, useState } from "react";
import Review from "./Review";
import Details from "./Details";
import Link from "next/link";
import KMLUploader from "../components/map/uploadKml";
import styles from "./admin.module.css";

export default function AdminPanel({ initialIsAuthed = false }) {
  const [isAuthed, setIsAuthed] = useState(initialIsAuthed);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const refreshData = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/atlas?live=1", { cache: "no-store" });
      if (!response.ok) throw Error();
      setData(await response.json());
    } catch {
      setError("Could not load the atlas. Check the database connection.");
    }
  }, []);
  useEffect(() => {
    if (isAuthed) refreshData();
  }, [isAuthed, refreshData]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError("");

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setLoginError(payload?.error || "Login failed");
      return;
    }

    setPassword("");
    setIsAuthed(true);
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setIsAuthed(false);
    setData(null);
  };

  if (!isAuthed) {
    return (
      <div className={styles.shell}>
        <div className={styles.loginCard}>
          <p className={styles.kicker}>Admin access</p>
          <h1 className={styles.title}>Project Control Room</h1>
          <p className={styles.subtitle}>
            Sign in to upload projects and edit their live status.
          </p>

          <form onSubmit={handleLogin} className={styles.form}>
            <label className={styles.label}>
              Admin password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={styles.input}
                placeholder="Enter admin password"
              />
            </label>

            {loginError && <div className={styles.error}>{loginError}</div>}

            <button type="submit" className={styles.primaryButton}>
              Sign in
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <div className={styles.headerCard}>
        <div>
          <p className={styles.kicker}>Admin dashboard</p>
          <h1 className={styles.title}>Project Control Room</h1>
          <p className={styles.subtitle}>
            Add new projects, inspect the full list, and update project status.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className={styles.secondaryButton}
        >
          Sign out
        </button>
      </div>

      {error && (
        <div className={styles.error}>
          {error} <button onClick={refreshData}>Retry</button>
        </div>
      )}
      {data ? (
        <Workspace data={data} refresh={refreshData} />
      ) : (
        !error && "Loading…"
      )}
    </div>
  );
}

function Workspace({ data, refresh }) {
  const [category, setCategory] = useState(data.categories[0]?._id);
  const [project, setProject] = useState("");
  const [component, setComponent] = useState("");
  const [draft, setDraft] = useState(null);
  const [editor, setEditor] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const cat =
    data.categories.find((c) => c._id === category) || data.categories[0];
  const projects = data.projects.filter((p) => p.category === category);
  const components = data.components.filter((c) => c.project === project);
  const layers = data.layers.filter(
    (l) => l.project === project && (!component || l.component === component),
  );
  const pickCategory = (id) => {
    setCategory(id);
    setProject("");
    setComponent("");
  };
  const pickProject = (id) => {
    setProject(id);
    setComponent("");
  };
  const controls = [
    ["category", "Category", data.categories, category, pickCategory],
    ["project", cat.projectLabel, projects, project, pickProject],
    ...(project && cat.componentLabel
      ? [["component", cat.componentLabel, components, component, setComponent]]
      : []),
  ];
  async function save(body) {
    setBusy(true);
    setMessage("");
    try {
      const original =
        body.kind === "layer"
          ? layers.find((l) => l._id === body.id)
          : editor?.row;
      body = {
        ...body,
        events: JSON.parse(body.timeline || "[]"),
        base: original?.revision || "",
      };
      if (draft)
        body = {
          ...draft.body,
          ...body,
          id: draft.body.id,
          base: draft.body.base,
          draftId: draft._id,
          version: draft.version,
          geometry: body.geometry || draft.body.geometry,
          filename: body.filename || draft.body.filename,
        };
      const res = await fetch("/api/admin/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok)
        throw Error(
          result.error ||
            (res.status === 413
              ? "File too large. Split into smaller layers."
              : "Save failed"),
        );
      await refresh();
      if (!body.id && result._id)
        controls.find((c) => c[0] === body.kind)[4](result._id);
      setEditor(null);
      setDraft(null);
      setMessage("Saved privately. Review the draft below to publish.");
      return true;
    } catch (e) {
      setMessage(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.grid}>
      <section className={styles.panel}>
        <p className={styles.kicker}>Atlas structure</p>
        <fieldset disabled={busy || !!draft} className={styles.fields}>
          {controls.map(([kind, label, list, value, select]) => (
            <div key={kind}>
              <label className={styles.label}>
                {label}
                <select
                  className={styles.select}
                  value={value}
                  onChange={(e) => {
                    select(e.target.value);
                    setEditor(null);
                    setMessage("");
                  }}
                >
                  {kind !== "category" && (
                    <option value="">
                      {kind === "component"
                        ? "All · Upload directly to project"
                        : "Choose " + label}
                    </option>
                  )}
                  {list.map((row) => (
                    <option key={row._id} value={row._id}>
                      {row.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.tools}>
                <button
                  className={styles.smallButton}
                  onClick={() => {
                    setEditor({ kind, label });
                    setMessage("");
                  }}
                >
                  + New {label}
                </button>
                {value && (
                  <button
                    className={styles.secondaryButton}
                    onClick={() => {
                      setEditor({
                        kind,
                        label,
                        row: list.find((x) => x._id === value),
                      });
                      setMessage("");
                    }}
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>
          ))}
          <Link href={"/" + (component || project || category)} target="_blank">
            View public map ↗
          </Link>
        </fieldset>
      </section>
      <section className={styles.panel}>
        {message && (
          <div role="status" className={styles.note}>
            {message}
          </div>
        )}
        {draft && (
          <button
            onClick={() => {
              setDraft(null);
              setEditor(null);
            }}
          >
            Exit draft editor
          </button>
        )}
        {editor ? (
          <Details
            key={editor.kind + (editor.row?._id || "")}
            {...editor}
            parent={editor.kind === "project" ? category : project}
            save={save}
            busy={busy}
            cancel={() => {
              setEditor(null);
              setDraft(null);
            }}
          />
        ) : project ? (
          <KMLUploader
            key={project + component + (draft?._id || "")}
            draft={draft?.body}
            {...{ project, component, layers, save, busy }}
          />
        ) : (
          <>
            <h2>Select or create a {cat.projectLabel.toLowerCase()}</h2>
            <p>
              Choose where to add your routes and stations. You can upload
              directly to a project or organise layers by{" "}
              {cat.componentLabel?.toLowerCase() || "status"}.
            </p>
          </>
        )}
      </section>
      <Review
        key={
          JSON.stringify(data.layers.map((l) => l.revision)) +
          message +
          String(busy)
        }
        refresh={refresh}
        edit={(d) => {
          const b = d.body;
          setDraft(d);
          const path =
            b.kind === "layer" ? b.project : b.parent || b.id || category;
          if (b.kind !== "category") setCategory(path.split("/")[0]);
          setProject(
            b.kind === "layer"
              ? b.project
              : b.kind === "component"
                ? b.parent
                : "",
          );
          setComponent(b.component || "");
          setEditor(
            b.kind === "layer"
              ? null
              : { kind: b.kind, label: b.kind, row: { ...b, _id: b.id } },
          );
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}

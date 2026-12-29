import Milestones from "./Milestones";
import { useState } from "react";
import s from "./admin.module.css";

export default function Details({
  kind,
  label,
  parent,
  row,
  save,
  busy,
  cancel,
}) {
  const [facts, setFacts] = useState(row?.facts || []);
  const input = (field, title, initial = "", type = "text") => (
    <label className={s.label}>
      {title}
      <input
        className={s.input}
        name={field}
        type={type}
        defaultValue={row?.[field] ?? initial}
        required={field === "name"}
      />
    </label>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({
          ...Object.fromEntries(new FormData(e.currentTarget)),
          kind,
          parent,
          id: row?._id,
          facts,
        });
      }}
    >
      <h2>
        {row ? "Edit" : "New"} {label}
      </h2>
      <fieldset className={s.fields} disabled={busy}>
        {input("name", "Name")}
        {input("shortName", "Short name")}
        {kind === "project" && (
          <>
            {input("authority", "Authority (optional, e.g. NHAI)")}
            <label className={s.label}>
              Project structure
              <select
                name="role"
                className={s.input}
                disabled={!!row?._id}
                defaultValue={
                  row?.role || (parent === "metros" ? "network" : "route")
                }
              >
                <option value="route">Route with packages</option>
                <option value="network">Network with routes</option>
              </select>
            </label>
          </>
        )}
        {row ? (
          <small>Public path /{row._id}</small>
        ) : (
          input("slug", "URL slug (defaults to name)")
        )}
        {kind === "category" && (
          <>
            {input("projectLabel", "Project label", "Project")}
            {input(
              "componentLabel",
              "Component label (leave blank to disable)",
            )}
            {input("color", "Accent colour", "#176658", "color")}
          </>
        )}
        <label className={s.label}>
          Description
          <textarea
            className={s.input}
            rows={4}
            name="description"
            defaultValue={row?.description}
          />
        </label>
        {input("source", "Source link", "", "url")}
        <Milestones row={row} />
        {facts.map((fact, i) => (
          <div className={s.tools} key={i}>
            {["label", "value"].map((field) => (
              <input
                key={field}
                className={s.input}
                placeholder={field}
                aria-label={"Fact " + field}
                required
                value={fact[field]}
                onChange={(e) =>
                  setFacts(
                    facts.map((f, j) =>
                      i === j ? { ...f, [field]: e.target.value } : f,
                    ),
                  )
                }
              />
            ))}
            <button
              type="button"
              onClick={() => setFacts(facts.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className={s.smallButton}
          onClick={() => setFacts([...facts, { label: "", value: "" }])}
        >
          + Add fact
        </button>
        <div className={s.tools}>
          <button className={s.primaryButton}>Save draft</button>
          <button type="button" className={s.secondaryButton} onClick={cancel}>
            Cancel
          </button>
        </div>
      </fieldset>
    </form>
  );
}

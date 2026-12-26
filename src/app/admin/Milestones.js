import { useState } from "react";
import { stages } from "../lib/catalog.mjs";
import s from "./admin.module.css";
export default function Milestones({ row, layer }) {
  const [events, set] = useState(row?.events || []);
  return (
    <>
      <label className={s.label}>
        Official distance (km)
        <input
          className={s.input}
          name="officialKm"
          type="number"
          min="0"
          step="any"
          defaultValue={row?.officialKm}
        />
      </label>
      <label className={s.label}>
        Last verified
        <input
          className={s.input}
          name="verified"
          type="date"
          defaultValue={row?.verified}
        />
      </label>
      <input type="hidden" name="timeline" value={JSON.stringify(events)} />
      {events.map((event, i) => {
        const change = (fields) =>
          set(events.map((e, j) => (j === i ? { ...e, ...fields } : e)));
        return (
          <fieldset className={s.fields} key={i}>
            <legend>Milestone {i + 1}</legend>
            {["title", "date", "source"].map((k) => (
              <label key={k}>
                {k}
                <input
                  className={s.input}
                  type={k === "source" ? "url" : k === "date" ? "date" : "text"}
                  required={k !== "source"}
                  value={event[k] || ""}
                  onChange={(e) => change({ [k]: e.target.value })}
                />
              </label>
            ))}
            {layer && (
              <select
                aria-label="Stage transition"
                className={s.select}
                value={event.status || ""}
                onChange={(e) => change({ status: e.target.value })}
              >
                <option value="">No stage change</option>
                {Object.entries(stages).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            )}
            <label>
              <input
                type="checkbox"
                checked={!!event.planned}
                onChange={(e) => change({ planned: e.target.checked })}
              />{" "}
              Planned
            </label>
            <button
              type="button"
              onClick={() => set(events.filter((_, j) => i !== j))}
            >
              Remove milestone
            </button>
          </fieldset>
        );
      })}
      <button
        type="button"
        className={s.smallButton}
        onClick={() => set([...events, {}])}
      >
        + Add milestone
      </button>
      <input
        className={s.input}
        name="summary"
        placeholder="Change summary"
        aria-label="Change summary"
      />
    </>
  );
}

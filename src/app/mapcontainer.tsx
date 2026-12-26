"use client";
import type { AtlasView } from "../types/atlas";
import Link from "next/link";
import { useState } from "react";
import Viewer from "./Viewer";
import { stages } from "./lib/catalog.mjs";
import s from "./mapcontainer.module.css";

function Directory({ categories, projects, layers }: AtlasView) {
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("");
  const [stage, setStage] = useState("");
  const matches = projects.filter(
    (p) =>
      (!cat || p.category === cat) &&
      [p.name, p.shortName, p.description]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!stage || layers.some((l) => l.project === p._id && l.status === stage)),
  );
  return (
    <main className={s.directory}>
      <p className={s.kicker}>National Infra Atlas</p>
      <h1>Explore projects</h1>
      <div className={s.controls}>
        <input
          type="search"
          placeholder="Search projects"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Category"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Status"
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          <option value="">All stages</option>
          {Object.entries(stages).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className={s.cards}>
        {matches.map((p) => (
          <Link key={p._id} href={"/" + p._id}>
            <span className={s.kicker}>
              {categories.find((c) => c._id === p.category)?.name}
            </span>
            <h2>{p.name} ↗</h2>
            <p>{p.description}</p>
            <small>
              {Array.from(
                new Set(
                  layers
                    .filter((l) => l.project === p._id)
                    .map((l) => stages[l.status]),
                ),
              ).join(" · ")}
            </small>
          </Link>
        ))}
      </div>
      {!matches.length && <p>No matching projects.</p>}
    </main>
  );
}

export default function MapContainer(props: AtlasView) {
  return props.directory ? (
    <Directory {...props} />
  ) : (
    <Viewer
      {...props}
      category={props.category}
      item={props.item}
      part={props.part}
    />
  );
}

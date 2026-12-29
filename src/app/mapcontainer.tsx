"use client";
import type { AtlasView, AtlasInfo } from "../types/atlas";
import Link from "next/link";
import { useMemo, useState } from "react";
import Viewer from "./Viewer";
import { stages } from "./lib/catalog.mjs";
import s from "./mapcontainer.module.css";

function Directory({ categories, projects, components, layers }: AtlasView) {
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("");
  const [stage, setStage] = useState("");
  const query = search.trim().toLowerCase();
  const statuses = useMemo(() => {
    const byRoute = new Map<string, Set<keyof typeof stages>>();
    for (const layer of layers) {
      const id = layer.routeId || layer.project;
      const values = byRoute.get(id) ?? new Set<keyof typeof stages>();
      values.add(layer.status);
      byRoute.set(id, values);
    }
    return byRoute;
  }, [layers]);
  const routes = useMemo(
    () =>
      projects.flatMap<AtlasInfo & { category: string; group: string }>((p) => {
        const lines = components.filter(
          (c) => c.project === p._id && c.role === "route",
        );
        return lines.length
          ? lines.map((c) => ({
              ...c,
              category: p.category,
              group: [p.authority, p.name].filter(Boolean).join(" · "),
            }))
          : [{ ...p, group: p.authority || "" }];
      }),
    [projects, components],
  );
  const matches = routes.filter(
    (p) =>
      (!cat || p.category === cat) &&
      [p.group, p.name, p.shortName, p.description]
        .join(" ")
        .toLowerCase()
        .includes(query) &&
      (!stage || statuses.get(p._id)?.has(stage as keyof typeof stages)),
  );
  return (
    <main className={s.directory}>
      <p className={s.kicker}>National Infra Atlas</p>
      <h1>Explore routes</h1>
      <div className={s.controls}>
        <input
          type="search"
          aria-label="Search routes"
          placeholder="Search routes"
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
              {p.group && " · " + p.group}
            </span>
            <h2>{p.name} ↗</h2>
            <p>{p.description}</p>
            <small>
              {Array.from(statuses.get(p._id) ?? [], (key) => stages[key]).join(
                " · ",
              )}
            </small>
          </Link>
        ))}
      </div>
      {!matches.length && <p>No matching routes.</p>}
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

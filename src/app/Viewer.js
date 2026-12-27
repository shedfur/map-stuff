"use client";
import { useEffect, useMemo, useState, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { stages, presets } from "./lib/catalog.mjs";
import { atYear, summarize, unique, updates } from "./lib/insights.mjs";
import { delhi, metroLines } from "./lib/metro";
import { useGeometry } from "./lib/useGeometry";
import bounds from "../../data/states.json";
import s from "./mapcontainer.module.css";
const MapView = dynamic(() => import("./components/map/map"), { ssr: false });
const regions = Object.keys(bounds).filter((n) => !n.startsWith("DISPUTED"));
const label = (n) => n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const colors = ["#08735a", "#c86d12", "#3167d8"];
const distance = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const title = (rows, id) => rows.find((r) => r._id === id)?.name || id;
const camera = (v) => {
  const a = v?.split(",").map(Number);
  return a?.length === 3 &&
    a.every(Number.isFinite) &&
    Math.abs(a[0]) <= 180 &&
    Math.abs(a[1]) <= 85 &&
    a[2] >= 1 &&
    a[2] <= 19
    ? a
    : null;
};
function Search() {
  const [q, set] = useState(""),
    [results, show] = useState([]),
    [recent, save] = useState([]),
    [open, toggle] = useState(false),
    [index, focus] = useState(0),
    [error, note] = useState("");
  useEffect(() => {
    try {
      save(JSON.parse(localStorage.atlasRecent || "[]"));
    } catch {}
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    focus(0);
    show([]);
    note("");
    if (!q.trim()) return;
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/search?q=" + encodeURIComponent(q), {
          signal: controller.signal,
        });
        if (!r.ok) throw Error();
        const list = await r.json();
        show(list);
        if (!list.length) note("No matches");
      } catch {
        if (!controller.signal.aborted) note("Search unavailable");
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);
  const list = q.trim() ? results : recent;
  function go(r) {
    if (!r) return;
    try {
      localStorage.atlasRecent = JSON.stringify(
        [r, ...recent.filter((x) => x.name !== r.name)].slice(0, 5),
      );
    } catch {}
    const p = new URLSearchParams();
    if (r.type === "Contract") p.set("contract", r.name.split(" · ")[0]);
    if (r.center)
      p.set("view", [...r.center, r.type === "Station" ? 15 : 10].join(","));
    if (r.layer) p.set("layer", r.layer);
    location.assign("/" + r.path + "?" + p);
  }
  return (
    <div
      className={s.search}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <input
        type="search"
        aria-label="Search the atlas"
        placeholder="Search projects, stations, cities…"
        value={q}
        onFocus={() => toggle(true)}
        onChange={(e) => {
          set(e.target.value);
          toggle(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") toggle(false);
          if (e.key === "Enter" && open) go(list[index]);
          if (e.key.startsWith("Arrow") && list.length) {
            e.preventDefault();
            focus(
              (index + (e.key === "ArrowUp" ? -1 : 1) + list.length) %
                list.length,
            );
          }
        }}
      />
      {open && (list.length > 0 || error) && (
        <div>
          {!q && <small>Recent searches</small>}
          {error}
          {list.map((r, i) => (
            <button key={i} aria-pressed={index === i} onClick={() => go(r)}>
              {r.name}
              <small>
                {r.type} · {r.path || "GeoNames"}
              </small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Metrics({ rows, state, categories, operatingKm }) {
  const m = summarize(rows, state);
  return (
    <div className={s.metrics}>
      {operatingKm ? (
        <>
          <strong>
            {operatingKm} <small>official operating km</small>
          </strong>
          <p>
            {summarize(rows.filter((l) => l.status === "completed")).count}{" "}
            operating station entries · interchanges counted per line
          </p>
          <small>Mapped distances by stage · {distance(m.km)} km total</small>
        </>
      ) : (
        <>
          <strong>
            {distance(m.km)} <small>mapped km</small>
          </strong>
          <p>
            {m.projects} {m.projects === 1 ? "project" : "projects"}
            {m.count > 0 && " · " + m.count + " station points"}
          </p>
        </>
      )}
      <div className={s.strip}>
        {Object.values(m.byStage).map((n, i) => (
          <span
            key={i}
            style={{
              background: colors[i],
              width: (m.km ? (n / m.km) * 100 : 0) + "%",
            }}
          />
        ))}
      </div>
      {Object.entries(stages).map(([k, v], i) => (
        <div className={s.row} key={k}>
          <i style={{ background: colors[i] }} />
          {v}
          <b>{distance(m.byStage[k])} km</b>
        </div>
      ))}
      {m.missing > 0 && <p>{m.missing} layers without measurements</p>}
      {m.planned > 0 && <p>{m.planned} projected layers</p>}
      {Object.keys(m.categories).length > 1 && (
        <details>
          <summary>By category</summary>
          {Object.entries(m.categories).map(([id, n]) => (
            <div key={id} className={s.row}>
              {title(categories, id)}
              <b>{distance(n)} km</b>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
function Info({ row }) {
  if (!row) return null;
  return (
    <>
      {row.description && <p className={s.description}>{row.description}</p>}
      {row.officialKm != null && <p>Official length · {row.officialKm} km</p>}
      {row.verified && <p>Last verified · {row.verified}</p>}
      {row.facts?.map(({ label, value }, i) => (
        <div key={i} className={s.row}>
          {label}
          <strong>{value}</strong>
        </div>
      ))}
      {row.sources?.length > 0 && (
        <details>
          <summary>Source documents · {row.sources.length}</summary>
          {row.sources.map((url, i) => (
            <p key={i}>
              <a href={url} target="_blank" rel="noreferrer">
                {i + 1}. {url.split("/")[2]} ↗
              </a>
            </p>
          ))}
        </details>
      )}
      {!row.sources?.length && row.source && (
        <a href={row.source} target="_blank" rel="noreferrer">
          Source ↗
        </a>
      )}
    </>
  );
}
function MetroContracts({ contracts, line, query, setQuery, theme }) {
  const rows = contracts.filter(
    (c) =>
      (!line || c.line === line) &&
      [c.package, c.contractor, c.scope, metroLines.get(c.line).name]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className={s.contracts}>
      <input
        type="search"
        aria-label="Search metro contracts"
        placeholder="Contractor, package or station"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p aria-live="polite">
        {rows.length} {rows.length === 1 ? "record" : "records"} · Selected
        contracts across all years. Values are original awards. Scopes can
        overlap.
      </p>
      {rows.map((c) => {
        const route = metroLines.get(c.line);
        return (
          <article key={c.package || c.scope}>
            <div className={s.contractHeading}>
              <Link
                href={
                  "/" +
                  c.line +
                  "?theme=" +
                  theme +
                  "&contract=" +
                  encodeURIComponent(c.package || c.contractor)
                }
              >
                <i style={{ background: route.color }} />
                {route.name}
              </Link>
              <strong>{c.package}</strong>
            </div>
            <h3>{c.contractor}</h3>
            <p>{c.scope}</p>
            {c.note && <p>{c.note}</p>}
            {c.awarded && (
              <div className={s.contractHeading}>
                <strong>
                  ₹
                  {c.crore.toLocaleString("en-IN", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  crore
                </strong>
                <time dateTime={c.awarded}>
                  {new Date(c.awarded).toLocaleDateString("en-GB", {
                    timeZone: "UTC",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </time>
              </div>
            )}
            <a
              href={c.sourceUrl + (c.page ? "#page=" + c.page : "")}
              target="_blank"
              rel="noreferrer"
            >
              {c.page
                ? "DMRC award register · p. " + c.page
                : "Afcons annual report"}{" "}
              ↗
            </a>
          </article>
        );
      })}
    </section>
  );
}
function MetroStations({ data, loading, theme }) {
  const [text, setText] = useState("");
  const stops = data
    .flatMap((l) =>
      (l.stationsGeojson?.features || []).map((f) => ({
        name: f.properties.name,
        links: f.properties.Interchange,
        line: metroLines.get(l.component),
        status: l.status,
        path: l.component,
        id: l._id,
        coords: f.geometry.coordinates,
      })),
    )
    .filter((s) => s.name.toLowerCase().includes(text.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className={s.packages}>
      <input
        type="search"
        aria-label="Find a metro station"
        placeholder="Find a station"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p>
        {loading
          ? "Loading stations…"
          : stops.length + " station entries on visible sections"}
      </p>
      {stops.map((stop) => (
        <a
          key={stop.id + stop.name}
          href={
            "/" +
            stop.path +
            "?theme=" +
            theme +
            "&view=" +
            [...stop.coords, 15].join(",") +
            "&layer=" +
            stop.id
          }
        >
          <b>
            <i className={s.lineDot} style={{ background: stop.line?.color }} />
            {stop.name} ↗
          </b>
          <span>
            {stop.line?.name} ·{" "}
            {stop.status === "completed" ? "Operational" : stages[stop.status]}
          </span>
          {stop.links && <span>Change for {stop.links}</span>}
        </a>
      ))}
    </div>
  );
}
function PackageList({ components, layers, href }) {
  const [q, set] = useState(""),
    [stage, filter] = useState("");
  const rows = components
    .map((c) => ({ ...c, layer: layers.find((l) => l.component === c._id) }))
    .filter(
      (c) =>
        c.project.startsWith("expressway/") &&
        (!stage || c.layer?.status === stage) &&
        [c.name, ...(c.facts?.map((f) => f.value) || [])]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
  return (
    <div className={s.packages}>
      <input
        type="search"
        value={q}
        onChange={(e) => set(e.target.value)}
        placeholder="Package, place or builder"
        aria-label="Find a package"
      />
      <select
        value={stage}
        aria-label="Package status"
        onChange={(e) => filter(e.target.value)}
      >
        <option value="">All stages</option>
        {Object.entries(stages).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <p>{rows.length} records · Latest published reports</p>
      {rows.map((c) => (
        <Link key={c._id} href={href(c._id)}>
          <b>{c.name} ↗</b>
          <span>{c.facts?.[0]?.value}</span>
          <span>{c.facts?.[1]?.value}</span>
          <small>
            {c.layer ? stages[c.layer.status] : "Proposed extension"} ·{" "}
            {c.officialKm} km
          </small>
        </Link>
      ))}
    </div>
  );
}
function Feed({ events }) {
  const [limit, set] = useState(8);
  return (
    <div className={s.feed}>
      {!events.length && <p>No milestones recorded.</p>}
      {events.slice(0, limit).map((e, i) => (
        <article key={i}>
          <small>
            {e.date} · {e.planned ? "Planned" : "Reported"}{" "}
            {e.status && "· " + stages[e.status]}
          </small>
          <p>{e.title}</p>
          <Link href={"/" + e.path}>{e.name}</Link>{" "}
          {e.source && (
            <a target="_blank" rel="noreferrer" href={e.source}>
              Source ↗
            </a>
          )}
          {e.verified && <p>Verified {e.verified}</p>}
        </article>
      ))}
      {events.length > limit && (
        <button onClick={() => set(limit + 20)}>More updates</button>
      )}
    </div>
  );
}
function ComparisonCard({
  field,
  id,
  atlas,
  theme,
  zoom,
  moved,
  year,
  initial,
}) {
  const state = field === "state" ? id : "";
  const rows = useMemo(
    () =>
      unique(
        atYear(atlas.layers, year).filter((l) =>
          state ? l.metrics?.regions?.[state] : l.project === id,
        ),
      ),
    [atlas, state, id, year],
  );
  const { data, loading, error, retry } = useGeometry(rows);
  const projects = atlas.projects.filter((p) =>
    rows.some((l) => l.project === p._id),
  );
  return (
    <div>
      <div style={{ height: "32vh" }}>
        <MapView
          key={id + theme}
          mapdata={data || []}
          camera={initial}
          fit={!loading && !state}
          regionBounds={bounds[state]}
          state={state}
          theme={theme}
          zoom={zoom}
          moved={moved}
        />
      </div>
      {error && <button onClick={retry}>Retry</button>}
      <Metrics rows={rows} state={state} categories={atlas.categories} />
      {!state && <Info row={projects[0]} />}
      <Feed events={updates({ projects, layers: rows })} />
    </div>
  );
}
function Compare({ params, theme, year, close, share }) {
  const [atlas, set] = useState(null),
    [field, mode] = useState(
      params.get("compare") === "state" ? "state" : "project",
    ),
    [ids, choose] = useState([params.get("a"), params.get("b")]),
    [sync, lock] = useState(params.get("sync") !== "0"),
    [zoom, change] = useState(null);
  const views = useRef([
    camera(params.get("left")),
    camera(params.get("right")),
  ]);
  useEffect(() => {
    fetch("/api/atlas")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (data.projects.length < 2 && !params.has("compare")) mode("state");
        set(data);
      })
      .catch(() => set(false));
  }, [params]);
  const options =
    field === "state"
      ? [...regions]
          .sort(
            (a, b) =>
              Number(!!atlas?.layers?.some((l) => l.metrics?.regions?.[b])) -
              Number(!!atlas?.layers?.some((l) => l.metrics?.regions?.[a])),
          )
          .map((_id) => ({ _id, name: label(_id) }))
      : atlas?.projects || [];
  const pair = ids.map((id, i) =>
    options.some((o) => o._id === id) ? id : options[i]?._id,
  );
  return (
    <div className={s.compare}>
      <div className={s.tools}>
        <button onClick={close}>← Map</button>
        <h2>Compare {year || "today"}</h2>
        <select
          aria-label="Compare by"
          value={field}
          onChange={(e) => {
            mode(e.target.value);
            choose([null, null]);
            views.current = [];
            change(null);
          }}
        >
          <option value="project">Projects</option>
          <option value="state">States</option>
        </select>
        <label>
          <input type="checkbox" checked={sync} onChange={() => lock(!sync)} />{" "}
          Sync zoom
        </label>
        <button
          onClick={() =>
            share({
              compare: field,
              a: pair[0],
              b: pair[1],
              sync: +sync,
              left: views.current[0],
              right: views.current[1],
            })
          }
        >
          Share
        </button>
      </div>
      {atlas === false ? (
        "Comparison unavailable"
      ) : !atlas ? (
        "Loading…"
      ) : options.length < 2 ? (
        "Two projects are needed. Choose States to compare regions."
      ) : (
        <div className={s.pair}>
          {pair.map((id, i) => (
            <div key={i}>
              <select
                aria-label={i ? "Second selection" : "First selection"}
                value={id}
                onChange={(e) => {
                  views.current[i] = null;
                  choose(pair.map((x, j) => (i === j ? e.target.value : x)));
                }}
              >
                {options.map((o) => (
                  <option key={o._id} value={o._id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <ComparisonCard
                {...{ id, atlas, theme, field, year }}
                initial={views.current[i]}
                zoom={sync ? zoom : null}
                moved={(v) => {
                  views.current[i] = v;
                  change(v[2]);
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export default function Viewer({
  categories,
  category,
  item,
  part,
  projects,
  components,
  contracts = [],
  layers,
}) {
  const params = useSearchParams();
  const current = part || item || category;
  const [selected, setSelected] = useState(
    params
      .get("status")
      ?.split(",")
      .filter((k) => Object.hasOwn(stages, k)) || presets.proposed,
  );
  const [hidden, hide] = useState(params.getAll("hide")),
    [stations, toggleStations] = useState(params.get("stations") !== "0");
  const [theme, style] = useState(
    [
      "light",
      "dark",
      "minimal",
      ...(process.env.NEXT_PUBLIC_SATELLITE_URL ? ["satellite"] : []),
    ].includes(params.get("theme"))
      ? params.get("theme")
      : "light",
  );
  const [state, region] = useState(
    regions.includes(params.get("state")) ? params.get("state") : "",
  );
  const [picking, pickState] = useState(false),
    [hits, select] = useState(params.getAll("layer")),
    [compare, compareMode] = useState(params.has("compare"));
  const [collapsed, fold] = useState(false),
    [height, resize] = useState(45),
    [query, search] = useState(""),
    [tab, show] = useState(
      item?._id === delhi && params.has("contract") ? "Contractors" : "Explore",
    ),
    [contractQuery, setContractQuery] = useState(
      params.get("contract") === "all" ? "" : params.get("contract") || "",
    );
  const [year, time] = useState(Number(params.get("year")) || 0),
    [play, start] = useState(false),
    [notice, say] = useState("");
  const panel = useRef(),
    view = useRef(camera(params.get("view")));
  const events = updates({ projects, components, layers: unique(layers) });
  const dmrc = item?._id === delhi;
  const metroLine = metroLines.get(part?._id);
  const lineContracts = part
    ? contracts.filter((c) => c.line === part._id)
    : contracts;
  const firms = [...new Set(lineContracts.map((c) => c.contractor))];
  const dme = projects.some((p) => p._id === "expressway/delhi-mumbai");
  const upeida = projects.some((p) => p.archive);
  const collection = category?.shortName === "UPEIDA";
  const packageView =
    !part && components.some((c) => c.project.startsWith("expressway/"));
  const packageHref = (id) => "/" + id + "?theme=" + theme;
  const years = events
    .filter((e) => e.status)
    .map((e) => Number(e.date.slice(0, 4)));
  const now = new Date().getFullYear(),
    min = Math.min(now, ...years),
    max = Math.max(now, ...years);
  useEffect(() => {
    if (!play) return;
    const timer = setTimeout(() => {
      if (year >= max) start(false);
      else time(year + 1);
    }, 1200);
    return () => clearTimeout(timer);
  }, [year, play, max]);
  const scoped = useMemo(
    () =>
      atYear(layers, year).filter((l) => !state || l.metrics?.regions?.[state]),
    [layers, year, state],
  );
  const visible = useMemo(
    () =>
      unique(
        scoped.filter(
          (l) =>
            selected.includes(l.status) &&
            ![l.category, l.project, l.component, l._id].some((id) =>
              hidden.includes(id),
            ),
        ),
      ),
    [scoped, selected, hidden],
  );
  const { data, loading, error, retry } = useGeometry(visible);
  const active = visible.filter((l) => hits.includes(l._id)),
    chosen = active.length === 1 ? active[0] : null;
  const group = !category
    ? "category"
    : !item
      ? "project"
      : !part
        ? "component"
        : "";
  const groups = (
    !category ? categories : !item ? projects : !part ? components : []
  ).filter((g) => !state || scoped.some((l) => l[group] === g._id));
  function toggle(id) {
    hide(
      hidden.includes(id) ? hidden.filter((k) => k !== id) : [...hidden, id],
    );
  }
  function pick(ids) {
    select(ids);
    if (ids.length) {
      fold(false);
      show("Explore");
      panel.current?.scrollTo(0, 0);
    }
  }
  function onState(n) {
    region(regions.includes(n) ? n : "");
    pickState(false);
    view.current = null;
    pick([]);
    fold(false);
  }
  function apply(list) {
    setSelected(list);
    const p = new URLSearchParams(location.search);
    p.set("status", list.join(",") || "none");
    window.history.replaceState(window.history.state, "", "?" + p);
  }
  async function share(extra = {}) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({
      view: view.current,
      status: selected.join(",") || "none",
      theme,
      year,
      state,
      stations: +stations,
      ...(tab === "Contractors" ? { contract: contractQuery || "all" } : {}),
      ...extra,
    }))
      if (v != null && v !== "") p.set(k, String(v));
    hidden.forEach((id) => p.append("hide", id));
    hits.forEach((id) => p.append("layer", id));
    const url = location.origin + location.pathname + "?" + p;
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied");
      setTimeout(() => say(""), 2200);
    } catch {
      window.prompt("Copy this view", url);
    }
  }
  const match = (g) =>
    [g.name, g.shortName].join(" ").toLowerCase().includes(query.toLowerCase());
  const href = (id) =>
    "/" +
    id +
    "?status=" +
    (selected.join(",") || "none") +
    "&theme=" +
    theme +
    "&year=" +
    year;
  const chosenPart = components.find((c) => c._id === chosen?.component),
    owner = projects.find((p) => p._id === chosen?.project);
  return (
    <main
      className={s.shell + " " + (collapsed ? s.folded : "")}
      style={{
        "--accent": category?.color || "#126955",
        "--sheet": height + "%",
      }}
    >
      {notice && (
        <div role="status" className={s.toast}>
          {notice}
        </div>
      )}
      {compare && (
        <Compare
          {...{ theme, year, params, share }}
          close={() => compareMode(false)}
        />
      )}
      <aside ref={panel} className={s.panel}>
        <button
          className={s.grip}
          aria-label="Resize details"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              resize(
                Math.max(
                  24,
                  Math.min(
                    77,
                    ((innerHeight - e.clientY) / (innerHeight - 64)) * 100,
                  ),
                ),
              );
          }}
          onClick={() => {
            if (height === 45) resize(65);
            else if (height === 65) resize(45);
          }}
        />
        <div className={s.trail}>
          <Link href="/">India</Link>
          {item && (
            <Link href={href(category._id)}>
              {" "}
              / {category.shortName || category.name}
            </Link>
          )}
          {part && <Link href={href(item._id)}> / {item.name}</Link>}
        </div>
        {active.length > 0 && (
          <section className={s.detail}>
            <button onClick={() => pick([])}>Clear selection ×</button>
            {active.length > 1 ? (
              <>
                <h2>Choose a route</h2>
                {active.map((l) => (
                  <button key={l._id} onClick={() => pick([l._id])}>
                    {l.name}
                  </button>
                ))}
              </>
            ) : (
              <>
                <h2>{chosen.name}</h2>
                <p>
                  {stages[chosen.status]} {chosen.planned && " · Planned"} ·{" "}
                  {owner?.name}
                </p>
                {metroLines.has(chosen.component) && (
                  <Link
                    href={
                      "/" + chosen.component + "?contract=all&theme=" + theme
                    }
                  >
                    View {metroLines.get(chosen.component).name} contractors ↗
                  </Link>
                )}
                <Info row={chosenPart || owner} />
                {!chosenPart && <Info row={chosen} />}
                <Link href={href(chosen.component || chosen.project)}>
                  Open details ↗
                </Link>
                <Feed
                  events={updates({
                    projects: owner ? [owner] : [],
                    layers: [chosen],
                  })}
                />
              </>
            )}
          </section>
        )}
        <h1>{state ? label(state) : current?.name || "National overview"}</h1>
        <div className={s.presets}>
          {[
            "Explore",
            ...(dmrc ? ["Stations", "Contractors"] : []),
            ...(packageView ? ["Packages"] : []),
            "Layers",
            "Updates",
          ].map((t) => (
            <button
              key={t}
              className={tab === t ? s.active : ""}
              onClick={() => show(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "Stations" ? (
          <MetroStations data={data} loading={loading} theme={theme} />
        ) : tab === "Contractors" ? (
          <MetroContracts
            contracts={contracts}
            line={part?._id}
            query={contractQuery}
            setQuery={setContractQuery}
            theme={theme}
          />
        ) : tab === "Packages" ? (
          <PackageList
            components={components}
            layers={layers}
            href={packageHref}
          />
        ) : tab === "Updates" ? (
          <Feed events={events} />
        ) : (
          <>
            {tab === "Explore" && (
              <>
                {dmrc && firms.length > 0 && (
                  <button
                    type="button"
                    className={s.contractPreview}
                    onClick={() => {
                      setContractQuery("");
                      show("Contractors");
                    }}
                  >
                    <strong>
                      Contractors · {lineContracts.length}{" "}
                      {lineContracts.length === 1 ? "contract" : "contracts"} →
                    </strong>
                    <span>
                      {firms.slice(0, 3).join(" · ")}
                      {firms.length > 3 && " +" + (firms.length - 3) + " more"}
                    </span>
                  </button>
                )}
                <Metrics
                  rows={visible}
                  state={state}
                  categories={categories}
                  operatingKm={
                    dmrc && !year && !state && visible.length === layers.length
                      ? current.officialKm
                      : undefined
                  }
                />
                {part && layers.length > 0 && !dmrc && (
                  <p className={s.kicker}>
                    {stages[layers[0].status]} · Latest published report
                  </p>
                )}
                {dmrc && (
                  <>
                    <div className={s.download}>
                      <a href={metroLine?.file || "/dmrc.kmz"} download>
                        Download {metroLine ? "line" : "Delhi Metro"} KMZ ↓
                      </a>
                      <span>
                        Solid lines are open. Dashes show construction and dots
                        show proposals.
                      </span>
                    </div>
                    {!part && (
                      <section>
                        <h2>Lines · current network</h2>
                        {components.map((c) => {
                          const line = metroLines.get(c._id);
                          return (
                            <Link
                              key={c._id}
                              className={s.row}
                              href={packageHref(c._id)}
                            >
                              <i
                                className={s.lineDot}
                                style={{ background: line?.color }}
                              />
                              {c.name} ↗
                              <small>
                                {c.officialKm
                                  ? c.officialKm + " km"
                                  : "In progress"}
                              </small>
                            </Link>
                          );
                        })}
                      </section>
                    )}
                  </>
                )}
                {!item && projects.some((p) => p._id === delhi) && (
                  <Link className={s.download} href="/metros/delhi">
                    Delhi Metro · DMRC ↗
                  </Link>
                )}
                <Info row={current} />
                {upeida && (
                  <div className={s.download}>
                    {!collection && (
                      <Link href="/upeida">UPEIDA expressways ↗</Link>
                    )}
                    <a href={item?.archive || "/upeida.kmz"} download>
                      {item ? "Download project KMZ" : "Download UPEIDA KMZ"} ↓
                    </a>
                  </div>
                )}
                {collection && (
                  <section>
                    <h2>Expressways</h2>
                    {projects.map((p) => (
                      <Link
                        key={p._id}
                        className={s.row}
                        href={packageHref(p._id)}
                      >
                        {p.name} ↗
                        <small>
                          {p.officialKm ? p.officialKm + " km" : "Proposed"}
                        </small>
                      </Link>
                    ))}
                  </section>
                )}
                {dme && (
                  <div className={s.download}>
                    {!item && (
                      <Link href={packageHref("expressway/delhi-mumbai")}>
                        Delhi–Mumbai Expressway ↗
                      </Link>
                    )}
                    <a href="/delhi-mumbai.kmz" download>
                      Download package KMZ ↓
                    </a>
                  </div>
                )}
                {part && (
                  <section>
                    <h2>{category.componentLabel || "Component"} history</h2>
                    <Feed events={events} />
                  </section>
                )}
                <section>
                  <h2>Timeline · {year || "Present"}</h2>
                  {years.length ? (
                    <>
                      <input
                        aria-label="Timeline year"
                        type="range"
                        min={min}
                        max={max}
                        value={year || now}
                        onChange={(e) => {
                          start(false);
                          time(+e.target.value);
                        }}
                      />
                      <div className={s.tools}>
                        <button
                          disabled={(year || now) <= min}
                          onClick={() => time((year || now) - 1)}
                        >
                          −1
                        </button>
                        <button
                          onClick={() => {
                            if (!play && (!year || year === max)) time(min);
                            start(!play);
                          }}
                        >
                          {play ? "Pause" : "Play"}
                        </button>
                        <button
                          disabled={(year || now) >= max}
                          onClick={() => time((year || now) + 1)}
                        >
                          +1
                        </button>
                        <button
                          onClick={() => {
                            time(0);
                            start(false);
                          }}
                        >
                          Present
                        </button>
                      </div>
                    </>
                  ) : (
                    <p>No dated stage changes.</p>
                  )}
                  {year > 0 && (
                    <p>
                      Year-end view ·{" "}
                      {
                        layers.filter((l) => !l.events?.some((e) => e.status))
                          .length
                      }{" "}
                      undated layers excluded
                    </p>
                  )}
                </section>
              </>
            )}
            <section>
              <h2>Construction status</h2>
              <div className={s.presets}>
                {Object.entries(presets).map(([key, list], i) => (
                  <button
                    key={key}
                    className={selected.join() === list.join() ? s.active : ""}
                    onClick={() => apply(list)}
                  >
                    {["Completed", "Completed + U/C", "All"][i]}
                  </button>
                ))}
              </div>
              {Object.entries(stages).map(([key, v]) => (
                <label className={s.check} key={key}>
                  <input
                    type="checkbox"
                    checked={selected.includes(key)}
                    onChange={() =>
                      apply(
                        Object.keys(stages).filter((k) =>
                          k === key
                            ? !selected.includes(k)
                            : selected.includes(k),
                        ),
                      )
                    }
                  />
                  {v}
                  <small>{scoped.filter((l) => l.status === key).length}</small>
                </label>
              ))}
              <label className={s.check}>
                <input
                  type="checkbox"
                  checked={stations}
                  onChange={() => toggleStations(!stations)}
                />{" "}
                Show stations and reference points
              </label>
            </section>
            <section>
              <h2>Region</h2>
              <select
                aria-label="State or union territory"
                value={state}
                onChange={(e) => onState(e.target.value)}
              >
                <option value="">All India</option>
                {regions.map((n) => (
                  <option key={n} value={n}>
                    {label(n)}
                  </option>
                ))}
              </select>
              <button
                aria-pressed={picking}
                onClick={() => pickState(!picking)}
              >
                {picking ? "Tap a state on the map…" : "Select on map"}
              </button>
              {state && (
                <p>Distances within the state. Routes shown in full.</p>
              )}
              {state && layers.some((l) => !l.metrics) && (
                <p>Unmeasured layers excluded.</p>
              )}
            </section>
            {groups.length > 0 && (
              <section>
                <h2>
                  {!category
                    ? "Categories"
                    : !item
                      ? category.projectLabel
                      : category.componentLabel}{" "}
                  · {groups.length}
                </h2>
                {groups.length > 4 && (
                  <input
                    type="search"
                    placeholder="Find by name"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                )}
                {groups.filter(match).map((g) => (
                  <div key={g._id} className={s.row}>
                    <input
                      aria-label={"Show " + g.name}
                      type="checkbox"
                      checked={!hidden.includes(g._id)}
                      onChange={() => toggle(g._id)}
                    />
                    <Link href={href(g._id)}>{g.name} ↗</Link>
                    <small>
                      {scoped.filter((l) => l[group] === g._id).length} layers
                    </small>
                  </div>
                ))}
              </section>
            )}
            {item && (
              <section>
                <h2>Map layers</h2>
                {scoped.filter(match).map((l) => (
                  <div className={s.row} key={l._id}>
                    <input
                      aria-label={"Show " + l.name}
                      type="checkbox"
                      checked={!hidden.includes(l._id)}
                      disabled={
                        hidden.includes(l.component) ||
                        !selected.includes(l.status)
                      }
                      onChange={() => toggle(l._id)}
                    />
                    <button onClick={() => pick([l._id])}>{l.name}</button>
                    <small>{stages[l.status]}</small>
                  </div>
                ))}
              </section>
            )}
          </>
        )}
        <p>
          <a href="https://www.geonames.org/">City search © GeoNames</a> ·{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
        </p>
      </aside>
      <div className={s.map}>
        <div className={s.toolbar}>
          <button aria-label="Toggle sidebar" onClick={() => fold(!collapsed)}>
            ☰
          </button>
          <Search />
          <select
            aria-label="Map theme"
            value={theme}
            onChange={(e) => style(e.target.value)}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="minimal">Minimal</option>
            <option
              value="satellite"
              disabled={!process.env.NEXT_PUBLIC_SATELLITE_URL}
            >
              Satellite
              {!process.env.NEXT_PUBLIC_SATELLITE_URL && " · unavailable"}
            </option>
          </select>
          <button onClick={() => compareMode(true)}>Compare</button>
          <button onClick={() => share()}>Share</button>
        </div>
        <MapView
          key={theme + state}
          mapdata={data || []}
          {...{ stations, theme, state, picking, onState, pick }}
          camera={view.current}
          moved={(v) => (view.current = v)}
          selected={chosen?._id}
          fit={!!current && !state && !loading}
          regionBounds={bounds[state]}
        />
        <div className={s.badge} role="status">
          {error ? (
            <button onClick={retry}>Loading failed · Retry</button>
          ) : loading ? (
            "Loading map…"
          ) : (
            visible.length +
            (visible.length === 1 ? " visible layer" : " visible layers")
          )}
        </div>
      </div>
    </main>
  );
}

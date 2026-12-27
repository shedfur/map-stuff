"use client";
import { useEffect, useMemo, useState, useRef } from "react";
import dynamic from "next/dynamic";
import TopBar, { Icon } from "./components/TopBar";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { stages, presets } from "./lib/catalog.mjs";
import { atYear, summarize, unique, updates } from "./lib/insights.mjs";
import { delhi, metroLines } from "./lib/metro";
import { useGeometry } from "./lib/useGeometry";
import directions from "../../data/dmrc-contract-order.json";
import { railSource, railSourceTitle } from "./lib/railSources.mjs";
import rail from "../../data/mahsr.json";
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
  const input = useRef();
  useEffect(() => {
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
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
  useEffect(() => {
    if (open)
      input.current?.parentElement
        .querySelector('[aria-pressed="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [index, open]);
  function go(r) {
    if (!r) return;
    try {
      localStorage.atlasRecent = JSON.stringify(
        [r, ...recent.filter((x) => x.name !== r.name)].slice(0, 5),
      );
    } catch {}
    const p = new URLSearchParams();
    if (r.type === "Contract" && r.path === mahsr) {
      const id = r.name.split(" · ")[0];
      p.set("contract", id);
      location.assign(
        "/" + r.path + "?" + p + "#rail-" + encodeURIComponent(id),
      );
      return;
    }
    if (r.type === "Contract") p.set("contract", r.name.split(" · ")[0]);
    if (r.type === "Station") p.set("station", r.name);
    if (r.type === "Station") p.set("focus", "station");
    if (r.center)
      p.set("view", [...r.center, r.type === "Station" ? 15 : 10].join(","));
    if (r.layer && r.type !== "Station") p.set("layer", r.layer);
    location.assign("/" + r.path + "?" + p);
  }
  return (
    <div
      className={s.search}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <Icon name="search" />
      <input
        ref={input}
        type="search"
        aria-label="Search the atlas"
        placeholder="Search the atlas"
        value={q}
        onFocus={() => toggle(true)}
        onChange={(e) => {
          set(e.target.value);
          toggle(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            toggle(false);
            e.currentTarget.blur();
          }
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
      {!q && <kbd>Ctrl K</kbd>}
      {open && (list.length > 0 || error) && (
        <div>
          {!q && <small>Recent searches</small>}
          {error}
          {list.map((r, i) => (
            <button key={i} aria-pressed={index === i} onClick={() => go(r)}>
              {r.name}
              <small>
                {r.type} {r.context && " · " + r.context}{" "}
                {r.crore && " · ₹" + r.crore.toLocaleString("en-IN") + " crore"}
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
  const sources = [...new Set((row.sources || []).map(railSource))];
  return (
    <>
      {row.officialKm != null && <p>Official length · {row.officialKm} km</p>}
      {row.verified && <p>Last verified · {row.verified}</p>}
      {row.facts?.map(({ label, value }, i) => (
        <div key={i} className={s.row}>
          {label}
          <strong>{value}</strong>
        </div>
      ))}
      {row.description && <p className={s.description}>{row.description}</p>}
      {sources.length > 0 && (
        <details>
          <summary>Source documents · {sources.length}</summary>
          {sources.map((url, i) => (
            <p key={i}>
              <a href={url} target="_blank" rel="noreferrer">
                {i + 1}. {railSourceTitle(url)} ↗
              </a>
            </p>
          ))}
        </details>
      )}
      {!sources.length && row.source && (
        <a href={row.source} target="_blank" rel="noreferrer">
          Source ↗
        </a>
      )}
    </>
  );
}
function LineContractors({
  line,
  contracts,
  theme,
  requested,
  query,
  setQuery,
}) {
  const [filter, choose] = useState("");
  const matches = contracts.filter((c) =>
    [c.package, c.contractor, c.scope, c.category, c.station]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const groups = [...new Set(contracts.map((c) => c.category))];
  const rows = matches.filter((c) => !filter || c.category === filter);
  if (!contracts.length) return null;
  return (
    <div
      className={s.lineContractors}
      style={{ "--line": metroLines.get(line).color }}
    >
      <h3>
        Recorded contractors <small>· {contracts.length} contracts</small>
      </h3>
      <p>{directions[line]?.direction}</p>
      <a className={s.awardExport} href="/api/dmrc-contracts" download>
        Download DMRC register (CSV) · includes unassigned work
      </a>
      <div className={s.awardControls}>
        <input
          type="search"
          aria-label="Search metro contracts"
          placeholder="Contractor, package or station"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Contract work type"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All work types ({matches.length})</option>
          {groups.map((g) => (
            <option value={g} key={g}>
              {g} ({matches.filter((c) => c.category === g).length})
            </option>
          ))}
        </select>
      </div>
      <small aria-live="polite">
        {rows.length
          ? "Partial award history · In route order within each group"
          : "No matching contracts."}
      </small>
      {(query || filter) && (
        <button
          className={s.resetAwards}
          onClick={() => {
            choose("");
            setQuery("");
          }}
        >
          Clear filters
        </button>
      )}
      {groups.map((group) => {
        const list = rows.filter((c) => c.category === group);
        if (!list.length) return null;
        return (
          <section key={group}>
            <h4>
              {group} · {list.length}
            </h4>
            <ul>
              {list.map((c, i) => (
                <li key={c.package || c.scope}>
                  {(!i || c.station !== list[i - 1].station) && (
                    <div className={s.awardStop}>
                      {c.station || "Multiple locations or no confirmed start"}
                    </div>
                  )}
                  <details
                    open={
                      !!requested &&
                      (c.package === requested || c.contractor === requested)
                    }
                  >
                    <summary>
                      <strong>{c.contractor}</strong>
                      <span>
                        {c.package || "Package ID unavailable"}
                        {c.otherLines?.length ? " · Shared award" : ""}
                      </span>
                      <span>{c.scope}</span>
                    </summary>
                    <div className={s.contracts}>
                      <Award c={c} theme={theme} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
function MetroDirectory({ components, href }) {
  const byId = new Map(components.map((c) => [c._id, c]));
  return (
    <div>
      <div className={s.metroCaption}>
        Select a line to see its stations and contractors.
      </div>
      {[...metroLines].map(([id, line]) => {
        const c = byId.get(id);
        if (!c) return null;
        return (
          <Link
            key={id}
            href={href(id)}
            className={s.metroEntry}
            style={{ "--line": line.color }}
          >
            <div className={s.metroTitle}>
              <strong>{line.name}</strong>
              <span>
                {c.officialKm ? c.officialKm + " km" : "In progress"} ›
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
function Award({ c, theme }) {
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
      {c.otherLines?.length > 0 && (
        <p>Shared contract · values cover all included lines.</p>
      )}
      {c.note && <p>{c.note}</p>}
      {c.awarded && (
        <div className={s.contractHeading}>
          {c.crore != null && (
            <strong>
              ₹
              {c.crore.toLocaleString("en-IN", {
                maximumFractionDigits: 2,
              })}{" "}
              crore
            </strong>
          )}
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
        {c.sourceUrl.includes("WEC-")
          ? "DMRC work experience certificate"
          : c.page
            ? "DMRC award register · p. " + c.page
            : c.sourceUrl.includes("delhimetrorail.com")
              ? "DMRC major contractors"
              : "Afcons annual report"}{" "}
        ↗
      </a>
    </article>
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
    .filter((s) => s.name.toLowerCase().includes(text.trim().toLowerCase()));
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
            "&focus=station&station=" +
            encodeURIComponent(stop.name)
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
const mahsr = "high-speed-rail/mahsr";
function RailDirectory({ components, href, contract, data }) {
  const centers = new Map(
    data.flatMap((l) =>
      (l.stationsGeojson?.features || []).map((f) => [
        f.properties.name,
        f.geometry.coordinates,
      ]),
    ),
  );
  function stationHref(id, stop) {
    const point = centers.get(stop);
    return (
      href(id) +
      "&focus=station&station=" +
      encodeURIComponent(stop) +
      (point ? "&view=" + [...point, 14].join(",") : "")
    );
  }
  const [q, set] = useState("");
  const match = (...values) =>
    values.join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const parts = rail.civil
    .map((c) => ({ ...c, id: mahsr + "/" + c.code.toLowerCase() }))
    .filter((c) => components.some((p) => p._id === c.id));
  const sections = parts.filter((c) =>
    match(c.code, c.name, c.builder, c.scope, ...c.stations, "civil"),
  );
  const work = rail.contracts.filter((c) =>
    match(c.code, c.group, c.scope, c.builder),
  );
  return (
    <>
      <p className={s.subtitle}>
        {rail.officialKm} km · 12 stations · Under construction
      </p>
      <p>Mumbai BKC → Sabarmati via Ahmedabad</p>
      <details>
        <summary>Stations in route order</summary>
        {parts.flatMap((c) =>
          c.stations.map((stop) => (
            <Link className={s.row} key={stop} href={stationHref(c.id, stop)}>
              {stop}
              <strong>{c.code} ›</strong>
            </Link>
          )),
        )}
      </details>
      <small>
        Approximate locations ·{" "}
        <a href={rail.technical} target="_blank" rel="noreferrer">
          NHSRCL drawing ↗
        </a>{" "}
        ·{" "}
        <a href={rail.report} target="_blank" rel="noreferrer">
          Contract table ↗
        </a>
      </small>
      <div className={s.awardControls}>
        <input
          type="search"
          aria-label="Find a rail contractor or station"
          placeholder="Contractor, station or package"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {sections.length > 0 && (
        <>
          <h2>Civil contractors</h2>
          <div className={s.packages}>
            {sections.map((c) => (
              <Link prefetch={false} key={c.code} href={href(c.id)}>
                <b>
                  {c.code} · {c.name} ›
                </b>
                <span>{c.builder}</span>
                <small>
                  {c.month} · ≈ ₹{c.crore.toLocaleString("en-IN")} crore
                </small>
              </Link>
            ))}
          </div>
        </>
      )}
      {work.length > 0 && (
        <>
          <h2>Other recorded contracts</h2>
          {[...new Set(work.map((c) => c.group))].map((group) => (
            <details
              key={group}
              open={
                !!q ||
                work.some((c) => c.group === group && c.code === contract)
              }
            >
              <summary>{group}</summary>
              {work
                .filter((c) => c.group === group)
                .map((c) => (
                  <article
                    key={c.code}
                    className={s.railAward}
                    id={"rail-" + c.code}
                  >
                    <strong>
                      {c.code} · {c.builder}
                    </strong>
                    <p>{c.scope}</p>
                    {c.crore && (
                      <p>≈ ₹{c.crore.toLocaleString("en-IN")} crore</p>
                    )}
                    {c.sections.map((n) => (
                      <Link key={n} href={href(mahsr + "/c-" + n)}>
                        C-{n} ↗{" "}
                      </Link>
                    ))}
                    <a
                      href={railSource(c.source)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {railSourceTitle(railSource(c.source))} ↗
                    </a>
                  </article>
                ))}
            </details>
          ))}
        </>
      )}
      {!sections.length && !work.length && <p>No matching rail contracts.</p>}
    </>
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
      {!rows.length && <p>No matching sections</p>}
      {rows.map((c) => (
        <Link prefetch={false} key={c._id} href={href(c._id)}>
          <b>{c.name.split(" · ").at(-1)} ›</b>
          {c.name.includes(" · ") && <small>{c.name.split(" · ")[0]}</small>}
          <span>{c.facts?.[0]?.value}</span>
          <span>{c.facts?.[1]?.value}</span>
          <small>
            {c.layer ? stages[c.layer.status] : "Proposed extension"} ·{" "}
            {c.officialKm ? c.officialKm + " km" : ""}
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
            <a target="_blank" rel="noreferrer" href={railSource(e.source)}>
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
function Compare({ params, theme, year, close, share, initialProject }) {
  const [atlas, set] = useState(null),
    [field, mode] = useState(
      params.get("compare") === "state" ? "state" : "project",
    ),
    [ids, choose] = useState([
      params.get("a") || initialProject,
      params.get("b"),
    ]),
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
    options.some((o) => o._id === id)
      ? id
      : ids[1 - i]
        ? options.find((o) => o._id !== ids[1 - i])?._id
        : options[i]?._id,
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
  landmarks = [],
  navigation = [],
  snapshot = false,
  categories,
  category,
  item,
  part,
  projects,
  components,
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
    [height, resize] = useState(46),
    [filters, setFilters] = useState(false),
    [preview, setPreview] = useState(null),
    [station, setStation] = useState(params.get("station") || ""),
    [contractQuery, setContractQuery] = useState(
      params.get("contract") === "all" ? "" : params.get("contract") || "",
    );
  const [year, time] = useState(Number(params.get("year")) || 0),
    [play, start] = useState(false),
    [notice, say] = useState("");
  const dragOrigin = useRef(null);
  const panel = useRef(),
    view = useRef(camera(params.get("view")));
  const events = useMemo(
    () => updates({ projects, components, layers: unique(layers) }),
    [projects, components, layers],
  );
  const dmrc = item?._id === delhi;
  const requestedContract = metroLines.has(part?._id)
    ? params.get("contract")
    : null;
  const previousContract = useRef(requestedContract);
  useEffect(() => {
    if (!dmrc || previousContract.current === requestedContract) return;
    previousContract.current = requestedContract;
    select([]);
    setContractQuery(
      requestedContract === "all" ? "" : requestedContract || "",
    );
    fold(false);
    setFilters(false);
    setStation("");
    panel.current?.scrollTo(0, 0);
  }, [dmrc, requestedContract]);
  const metroLine = metroLines.get(part?._id);
  const collection = category?.shortName === "UPEIDA";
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
  const hasDetails = !!(item || collection || active.length || station);
  const shown = filters || (!collapsed && hasDetails);
  function close() {
    if (filters) {
      pickState(false);
      setFilters(false);
      return;
    }
    if (station || hits.length) {
      pick([]);
      return;
    }
    fold(true);
  }
  useEffect(() => {
    function escape(e) {
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (compare) compareMode(false);
        else close();
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });
  function resetFilters() {
    apply(presets.proposed);
    hide([]);
    time(0);
    start(false);
    region("");
    pickState(false);
    toggleStations(true);
    view.current = null;
  }
  const modified = !!(
    hidden.length ||
    state ||
    year ||
    selected.length !== 3 ||
    !stations
  );
  function rememberSelection(ids, name = "") {
    const url = new URL(location.href);
    url.searchParams.delete("layer");
    url.searchParams.delete("station");
    ids.forEach((id) => url.searchParams.append("layer", id));
    if (name) url.searchParams.set("station", name);
    if (url.href !== location.href) {
      window.history.replaceState(
        { ...window.history.state, atlasCamera: view.current },
        "",
      );
      window.history.pushState({ atlasCamera: view.current }, "", url);
    }
  }
  useEffect(() => {
    function restore() {
      const url = new URL(location.href);
      select(url.searchParams.getAll("layer"));
      setStation(url.searchParams.get("station") || "");
      fold(false);
      setFilters(false);
      panel.current?.scrollTo(0, 0);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function selectStation(name) {
    rememberSelection([], name);
    setStation(name);
    select([]);
    fold(false);
    setFilters(false);
    panel.current?.scrollTo(0, 0);
  }
  function toggle(id) {
    hide(
      hidden.includes(id) ? hidden.filter((k) => k !== id) : [...hidden, id],
    );
  }
  function pick(ids) {
    rememberSelection(ids);
    select(ids);
    setStation("");
    if (ids.length) {
      fold(false);
      setFilters(false);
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
      ...(contractQuery ? { contract: contractQuery } : {}),
      station,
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

  const href = (id) =>
    "/" +
    id +
    "?status=" +
    (selected.join(",") || "none") +
    "&theme=" +
    theme +
    "&year=" +
    year;
  const selectedLine =
    active.length && active.every((l) => l.component === active[0].component)
      ? components.find(
          (c) => c._id === active[0].component && c.contracts?.length,
        )
      : null;
  const chosenPart = components.find((c) => c._id === chosen?.component),
    owner = projects.find((p) => p._id === chosen?.project);
  const line = selectedLine || (!active.length && metroLine ? part : null);
  const focus = chosenPart || owner || current;
  const titleText =
    station ||
    (active.length > 1 && !line
      ? "Choose a route"
      : line?.name || focus?.name || chosen?.name);
  const road = item?.category === "expressway" && !part && !active.length;
  const stops = !station
    ? []
    : data.flatMap((l) =>
        (l.stationsGeojson?.features || [])
          .filter((f) => f.properties.name === station)
          .map((f) => ({ line: l.component, props: f.properties })),
      );
  const railStop = stops.find((stop) => stop.line?.startsWith(mahsr + "/"));
  const matchingLines = [...metroLines].filter(([id, route]) =>
    stops.some(
      (stop) =>
        stop.line === id || stop.props.Interchange?.includes?.(route.name),
    ),
  );
  const archive = dmrc
    ? metroLine?.file || "/dmrc.kmz"
    : item?.archive ||
      (item?._id === "expressway/delhi-mumbai"
        ? "/delhi-mumbai.kmz"
        : collection
          ? "/upeida.kmz"
          : null);
  const focusedLayers = line
    ? visible.filter((l) => l.component === line._id)
    : active.length
      ? active
      : visible;
  const history = active.length
    ? updates({ projects: owner ? [owner] : [], layers: active })
    : events;
  return (
    <>
      <TopBar
        navigation={navigation}
        active={category?._id}
        preview={setPreview}
        theme={theme}
        share={share}
      >
        <Search />
      </TopBar>
      <main
        data-theme={theme}
        className={s.shell + " " + (!shown ? s.folded : "")}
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
            initialProject={owner?._id || item?._id}
            {...{ theme, year, params, share }}
            close={() => compareMode(false)}
          />
        )}
        <aside ref={panel} className={s.panel}>
          <button
            className={s.grip}
            aria-label="Resize details"
            onPointerDown={(e) => {
              dragOrigin.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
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
            onClick={(e) => {
              if (!e.detail || Math.abs(e.clientY - dragOrigin.current) < 5)
                resize(height > 55 ? 35 : 70);
            }}
          />
          <div className={s.cardHeader}>
            <div className={s.trail}>
              {filters ? (
                "Map settings"
              ) : active.length || station ? (
                <button onClick={close}>‹ Back to map</button>
              ) : part ? (
                <Link href={href(item._id)}>‹ {item.name}</Link>
              ) : item ? (
                <Link href={href(category._id)}>‹ {category.name}</Link>
              ) : (
                "Map selection"
              )}
            </div>
            <button
              aria-label="Close details"
              onClick={() => {
                if (filters) close();
                else {
                  fold(true);
                  pick([]);
                }
              }}
            >
              <Icon name="close" />
            </button>
          </div>
          {filters ? (
            <>
              <div className={s.cardHeader}>
                <h1>Filters</h1>
                <button onClick={resetFilters}>Reset all</button>
              </div>
              {!category && (
                <section>
                  <h2>Infrastructure</h2>
                  {navigation.map((c) => (
                    <label key={c.id} className={s.check}>
                      <input
                        type="checkbox"
                        checked={!hidden.includes(c.id)}
                        onChange={() => toggle(c.id)}
                      />
                      {c.name}
                    </label>
                  ))}
                </section>
              )}
              <section>
                <h2>Construction status</h2>
                <div className={s.presets}>
                  {Object.entries(presets).map(([key, list], i) => (
                    <button
                      key={key}
                      className={
                        selected.join() === list.join() ? s.active : ""
                      }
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
                    <small>
                      {scoped.filter((l) => l.status === key).length}
                    </small>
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
                <h2>State or union territory</h2>
                <select
                  aria-label="State or union territory"
                  value={state}
                  onChange={(e) => onState(e.target.value)}
                >
                  <option value="">All states</option>
                  {regions.map((n) => (
                    <option key={n} value={n}>
                      {label(n)}
                    </option>
                  ))}
                </select>
                <button
                  aria-pressed={picking}
                  onClick={() => {
                    pickState(!picking);
                    setFilters(false);
                  }}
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
              <section>
                {" "}
                <h2>View map by year · {year || "Present"}</h2>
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
                        Today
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

              <button
                className={s.done}
                onClick={() => {
                  setFilters(false);
                  panel.current?.scrollTo(0, 0);
                }}
              >
                Show map
              </button>
            </>
          ) : (
            <>
              <h1
                style={
                  line
                    ? {
                        borderLeft:
                          "5px solid " + metroLines.get(line._id)?.color,
                        paddingLeft: 12,
                      }
                    : undefined
                }
              >
                {titleText}
              </h1>
              {station && railStop ? (
                <>
                  <p>High-speed rail · Under construction</p>
                  <Link className={s.row} href={packageHref(railStop.line)}>
                    Civil package {railStop.props.Package} ›
                  </Link>
                  <p>{railStop.props.Builder}</p>
                  <small>
                    Approximate station location · NHSRCL design drawing
                  </small>
                  <Link className={s.row} href={packageHref(mahsr)}>
                    All stations and contracts →
                  </Link>
                </>
              ) : station ? (
                <>
                  <p>{stops[0]?.props.Status || "Metro station"}</p>
                  <h2>Connecting lines</h2>
                  {matchingLines.map(([id, l]) => (
                    <Link className={s.row} key={id} href={packageHref(id)}>
                      <i
                        className={s.lineDot}
                        style={{ background: l.color }}
                      />
                      {l.name} →
                    </Link>
                  ))}
                  {!matchingLines.length && !loading && (
                    <p>Station details unavailable for this view.</p>
                  )}
                </>
              ) : active.length > 1 && !line ? (
                <div className={s.routeChoices}>
                  {active.map((l) => (
                    <button key={l._id} onClick={() => pick([l._id])}>
                      {l.name} ›
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  {chosen && (
                    <p className={s.kicker}>
                      {owner?.name} · {stages[chosen.status]}
                    </p>
                  )}
                  {line ? (
                    <>
                      <p className={s.subtitle}>
                        {line.officialKm
                          ? line.officialKm + " km in service"
                          : "Under construction"}
                        {line.facts?.find((f) => f.label === "Operating stops")
                          ?.value > 0 &&
                          " · " +
                            line.facts.find(
                              (f) => f.label === "Operating stops",
                            ).value +
                            " stops"}
                      </p>
                      <LineContractors
                        key={line._id + (requestedContract || "")}
                        line={line._id}
                        contracts={line.contracts || []}
                        requested={requestedContract}
                        query={contractQuery}
                        setQuery={setContractQuery}
                        theme={theme}
                      />
                      <details>
                        <summary>Stations and interchanges</summary>
                        <MetroStations
                          data={data.filter((l) => l.component === line._id)}
                          loading={loading}
                          theme={theme}
                        />
                      </details>
                      <details>
                        <summary>Sections and extensions</summary>
                        {layers
                          .filter((l) => l.component === line._id)
                          .map((l) => (
                            <button
                              className={s.sectionLink}
                              key={l._id}
                              onClick={() => pick([l._id])}
                            >
                              {l.name} · {stages[l.status]}
                            </button>
                          ))}
                      </details>
                    </>
                  ) : dmrc && !active.length ? (
                    <>
                      <MetroDirectory
                        components={components}
                        href={packageHref}
                      />
                      <details>
                        <summary>Find a station</summary>
                        <MetroStations
                          data={data}
                          loading={loading}
                          theme={theme}
                        />
                      </details>
                    </>
                  ) : item?._id === mahsr && !active.length && !part ? (
                    <RailDirectory
                      data={data}
                      components={components}
                      href={packageHref}
                      contract={params.get("contract")}
                    />
                  ) : road && components.length ? (
                    <>
                      <p className={s.subtitle}>
                        {item.officialKm
                          ? item.officialKm.toLocaleString("en-IN") + " km · "
                          : ""}
                        {layers.length} mapped sections
                      </p>
                      <h2>Who built each section?</h2>
                      <PackageList
                        components={components}
                        layers={scoped}
                        href={packageHref}
                      />
                    </>
                  ) : collection && !active.length ? (
                    <>
                      {projects.map((p) => (
                        <Link
                          className={s.row}
                          key={p._id}
                          href={packageHref(p._id)}
                        >
                          {p.name} ›
                        </Link>
                      ))}
                    </>
                  ) : (
                    <>
                      {focusedLayers.length > 0 &&
                        focusedLayers.every(
                          (l) => !l.metrics?.km && l.status === "proposed",
                        ) && (
                          <p>
                            Alignment unavailable. Points show approximate
                            locations only.
                          </p>
                        )}
                      <Info row={focus || chosen} />
                      {focus?.project === mahsr && (
                        <Link className={s.row} href={packageHref(mahsr)}>
                          All stations and contracts →
                        </Link>
                      )}
                    </>
                  )}
                  {chosen && chosen.component !== part?._id && (
                    <Link
                      className={s.row}
                      href={packageHref(chosen.component || chosen.project)}
                    >
                      View {line ? "full line" : "section"} →
                    </Link>
                  )}
                  {history.length > 0 && (
                    <details>
                      <summary>
                        {line
                          ? "Opening and construction history"
                          : "Construction history"}
                      </summary>
                      <Feed events={history} />
                    </details>
                  )}
                  {!!focusedLayers.some((l) => l.metrics?.km) && (
                    <details>
                      <summary>Distance by status</summary>
                      <Metrics
                        rows={focusedLayers}
                        state={state}
                        categories={categories}
                        operatingKm={
                          dmrc &&
                          !year &&
                          !state &&
                          visible.length === layers.length
                            ? current.officialKm
                            : undefined
                        }
                      />
                    </details>
                  )}
                  {(line || road || (!active.length && !part)) && (
                    <details>
                      <summary>Project information and sources</summary>
                      <Info row={focus} />
                    </details>
                  )}
                  {archive && (
                    <a className={s.download} href={archive} download>
                      Download map · KMZ ↓
                    </a>
                  )}
                </>
              )}
            </>
          )}
        </aside>
        <div className={s.map}>
          <div className={s.toolbar}>
            <button
              aria-pressed={filters}
              onClick={() => {
                pickState(false);
                setFilters(!filters);
                panel.current?.scrollTo(0, 0);
              }}
            >
              <Icon name="filter" />
              Filters{modified ? " •" : ""}
            </button>
            <label className={s.stylePicker}>
              <Icon name="style" />
              <select
                aria-label="Map style"
                value={theme}
                onChange={(e) => style(e.target.value)}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="minimal">Minimal</option>
                {process.env.NEXT_PUBLIC_SATELLITE_URL && (
                  <option value="satellite">Satellite</option>
                )}
              </select>
            </label>
            <button onClick={() => compareMode(true)}>
              <Icon name="compare" />
              Compare
            </button>
            {collapsed && hasDetails && (
              <button onClick={() => fold(false)}>Details</button>
            )}
          </div>
          <div className={s.chips}>
            {current && (
              <Link
                aria-label="Return to national map"
                href={"/?theme=" + theme}
              >
                {current.name} ×
              </Link>
            )}
            {modified && (
              <button onClick={resetFilters}>
                {[
                  state && label(state),
                  year,
                  selected.length !== 3 &&
                    selected.map((k) => stages[k]).join(", "),
                ]
                  .filter(Boolean)
                  .join(" · ") || "Reset filters"}{" "}
                ×
              </button>
            )}
            {picking && (
              <button onClick={() => pickState(false)}>
                Select a state on the map ×
              </button>
            )}
            {snapshot && <span>Read-only snapshot</span>}
          </div>
          <MapView
            key={theme + state}
            mapdata={data || []}
            {...{ stations, theme, state, picking, onState, pick, preview }}
            onStation={selectStation}
            stationTarget={params.get("focus") === "station"}
            landmarks={landmarks}
            inset={shown}
            camera={view.current}
            moved={(v) => {
              view.current = v;
            }}
            selected={chosen?._id}
            fit={!!current && !state && !loading}
            regionBounds={bounds[state]}
          />
          {(loading || error || !visible.length) && (
            <div className={s.badge} role="status">
              {error ? (
                <button onClick={retry}>Retry map</button>
              ) : loading ? (
                "Loading map…"
              ) : (
                <button onClick={resetFilters}>
                  No matches · Reset filters
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { metroLines } from "../lib/metro";
import s from "./topbar.module.css";

export function Icon({ name, size = 18 }) {
  const d = {
    search: "M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0",
    share: "M12 16V2m-5 5 5-5 5 5M4 12v9h16v-9",
    down: "M6 9l6 6 6-6",
    menu: "M3 5h18M3 12h18M3 19h18",
    close: "M5 5l14 14M19 5 5 19",
    filter: "M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6h4V3zM13 15v6h4v-6z",
    compare: "M2 5h7v14H2zM15 5h7v14h-7zM12 2v20",
    style: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
    home: "M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9",
    road: "M7 3 3 21M17 3l4 18M12 4v3m0 4v3m0 4v3",
    train:
      "M5 5q0-3 7-3t7 3v11q0 2-2 2H7q-2 0-2-2zM5 11h14M8 15h1m6 0h1M9 18l-3 4m9-4 3 4M12 4v7",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d[name]} />
    </svg>
  );
}
export default function TopBar({
  navigation = [],
  active,
  children,
  share,
  preview = () => {},
  theme = "light",
}) {
  const [open, set] = useState(""),
    [query, search] = useState(""),
    [city, choose] = useState(""),
    [state, region] = useState("");
  const box = useRef(),
    timer = useRef(),
    trigger = useRef();
  const change = useCallback(
    (id) => {
      clearTimeout(timer.current);
      set(id);
      search("");
      region("");
      preview(null);
    },
    [preview],
  );
  function hover(id, e) {
    if (e.pointerType !== "mouse" || !matchMedia("(hover:hover)").matches)
      return;
    clearTimeout(timer.current);
    if (open !== id)
      timer.current = setTimeout(() => change(id), id ? 330 : 240);
  }
  useEffect(() => {
    function outside(e) {
      if (!box.current?.contains(e.target)) change("");
    }
    function key(e) {
      if (e.key === "Escape" && open) {
        e.stopPropagation();
        change("");
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", key, true);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", key, true);
    };
  }, [open, change]);
  const group = navigation.find((c) => c.id === open);
  const rows =
    group?.items.filter(
      (p) =>
        p.name.toLowerCase().includes(query.trim().toLowerCase()) &&
        (!state || p.states.includes(state)),
    ) || [];
  const network = rows.find((p) => p.id === city) || rows[0];
  const link = (id, name, field = "project") => (
    <Link
      key={id}
      prefetch={false}
      href={"/" + id + "?theme=" + theme}
      onClick={() => change("")}
      onMouseEnter={() => preview({ field, id })}
      onMouseLeave={() => preview(null)}
    >
      {name}
    </Link>
  );
  function buttons(mobile) {
    return navigation.map((c) => (
      <button
        key={c.id}
        aria-expanded={open === c.id}
        data-active={active === c.id}
        onPointerEnter={(e) => {
          if (!mobile) {
            trigger.current = e.currentTarget;
            hover(c.id, e);
          }
        }}
        onClick={(e) => {
          trigger.current = e.currentTarget;
          change(open === c.id ? "" : c.id);
        }}
      >
        <Icon name={c.id === "expressway" ? "road" : "train"} />
        {c.name}
        <Icon name="down" size={14} />
      </button>
    ));
  }
  return (
    <header className={s.bar}>
      <Link className={s.brand} href="/" aria-label="National Infra Atlas home">
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <rect width="34" height="34" rx="10" fill="#09675d" />
          <path
            d="M7 25 16 8h3l8 17M11 19h13"
            fill="none"
            stroke="#fff"
            strokeWidth="3"
          />
          <circle cx="22" cy="19" r="3.4" fill="#a6efba" />
        </svg>
        <span>Infra Atlas</span>
      </Link>
      <nav
        ref={box}
        className={s.nav}
        aria-label="Browse infrastructure"
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
            change("");
        }}
        onPointerLeave={(e) => hover("", e)}
        onPointerEnter={() => clearTimeout(timer.current)}
      >
        <div className={s.desktop}>{buttons(false)}</div>
        <button
          className={s.browse}
          aria-expanded={!!open}
          onClick={(e) => {
            trigger.current = e.currentTarget;
            change(open ? "" : "browse");
          }}
        >
          <Icon name={open ? "close" : "menu"} />
          Browse
        </button>
        {open && (
          <div
            className={s.menu}
            onPointerEnter={() => clearTimeout(timer.current)}
          >
            <div className={s.mobile}>
              {group ? (
                <button onClick={() => change("browse")}>
                  ‹ Browse categories
                </button>
              ) : (
                buttons(true)
              )}
            </div>
            {group && (
              <>
                <div className={s.heading}>
                  <strong>{group.name}</strong>
                  {link(group.id, "Show all on map →", "category")}
                </div>
                <div className={s.find}>
                  <input
                    type="search"
                    aria-label={"Find " + group.name}
                    placeholder={
                      open === "metros"
                        ? "Find a city or network"
                        : "Find a route"
                    }
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  {open === "expressway" && (
                    <select
                      aria-label="Filter roads by state"
                      value={state}
                      onChange={(e) => region(e.target.value)}
                    >
                      <option value="">All states</option>
                      {[...new Set(group.items.flatMap((p) => p.states))]
                        .sort()
                        .map((n) => (
                          <option key={n} value={n}>
                            {n.toLowerCase()}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
                {!rows.length && <p>No matches. Try another name or state.</p>}
                {(open === "metros" || open === "high-speed-rail") &&
                network ? (
                  <div className={s.transit}>
                    <div className={s.networks}>
                      {rows.map((p) => (
                        <button
                          key={p.id}
                          aria-pressed={p === network}
                          onMouseEnter={() => choose(p.id)}
                          onFocus={() => choose(p.id)}
                          onClick={() => choose(p.id)}
                        >
                          {p.name} ›
                        </button>
                      ))}
                    </div>
                    <div>
                      {link(network.id, "View " + network.name + " →")}
                      <div className={s.links}>
                        {network.lines.map((l) =>
                          link(
                            l.id,
                            <>
                              <i
                                style={{
                                  background:
                                    metroLines.get(l.id)?.color || "#09675d",
                                }}
                              />
                              {metroLines.get(l.id)?.number &&
                              metroLines.get(l.id).number !== "Airport"
                                ? metroLines.get(l.id).number + " · "
                                : ""}
                              {l.name}
                            </>,
                            "component",
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={s.links}>
                    {rows.map((p) =>
                      link(
                        p.id,
                        <>
                          {p.name}
                          {p.proposed && <small>Proposed</small>}
                        </>,
                      ),
                    )}
                  </div>
                )}
                {open === "expressway" && group.items.some((p) => p.upeida) && (
                  <footer>{link("upeida", "UPEIDA expressways →")}</footer>
                )}
              </>
            )}
          </div>
        )}
      </nav>
      {children}
      {share && (
        <button
          className={s.share}
          onClick={() => share()}
          aria-label="Share map"
        >
          <Icon name="share" />
          <span>Share</span>
        </button>
      )}
    </header>
  );
}

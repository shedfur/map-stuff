"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { metroLines } from "../lib/metro";
import { filterTree } from "../lib/hierarchy.mjs";
import s from "./topbar.module.css";

export function Icon({ name, size = 18 }) {
  const d = {
    search: "M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0",
    share: "M12 16V2m-5 5 5-5 5 5M4 12v9h16v-9",
    down: "M6 9l6 6 6-6",
    menu: "M3 5h18M3 12h18M3 19h18",
    close: "M5 5l14 14M19 5 5 19",
    filter: "M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6h4V3zM13 15v6h4v-6z",
    style: "M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5",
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
    [selection, choose] = useState({});
  const box = useRef(),
    timer = useRef(),
    trigger = useRef();
  const change = useCallback(
    (id) => {
      clearTimeout(timer.current);
      set(id);
      search("");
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
  const rows = filterTree(group?.items || [], query.trim().toLowerCase());
  function tree(items, parent) {
    const groups = items.filter((p) => p.items.length);
    const current = groups.find((p) => p.id === selection[parent]) || groups[0];
    function select(id) {
      choose((prev) => ({ ...prev, [parent]: id }));
    }
    return (
      <>
        {current && (
          <div className={s.transit}>
            <div className={s.networks}>
              {groups.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={p === current}
                  onMouseEnter={() => select(p.id)}
                  onFocus={() => select(p.id)}
                  onClick={() => select(p.id)}
                >
                  {p.name} ›
                </button>
              ))}
            </div>
            <div>
              {link(
                current.id,
                "View " + current.name + " →",
                current.field || null,
              )}
              {tree(current.items, current.id)}
            </div>
          </div>
        )}
        <div className={s.links}>
          {items
            .filter((p) => !p.items.length)
            .map((p) => {
              const line = metroLines.get(p.id);
              return link(
                p.id,
                <>
                  {line && <i style={{ background: line.color }} />}
                  {line?.number && line.number !== "Airport"
                    ? line.number + " · "
                    : ""}
                  {p.name}
                  {p.proposed && <small>Proposed</small>}
                </>,
                p.field,
              );
            })}
        </div>
      </>
    );
  }
  const link = (id, name, field = "project") => (
    <Link
      key={id}
      prefetch={false}
      href={"/" + id + "?theme=" + theme}
      onClick={() => change("")}
      onMouseEnter={() => preview(field ? { field, id } : null)}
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
                        ? "Find a network or line"
                        : open === "expressway"
                          ? "Find an authority or route"
                          : "Find a route"
                    }
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </div>
                {!rows.length && <p>No matches. Try another name.</p>}
                {tree(rows, group.id)}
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

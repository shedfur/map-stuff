import { stages } from "./catalog.mjs";
export function atYear(layers, year) {
  if (!year) return layers;
  return layers.flatMap((l) => {
    const event = (l.events || [])
      .filter((e) => e.status && Number(e.date.slice(0, 4)) <= year)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    return event
      ? [{ ...l, status: event.status, planned: event.planned }]
      : [];
  });
}
export function unique(rows) {
  return [...new Map(rows.map((l) => [l._id, l])).values()];
}
export function summarize(rows) {
  const totals = {
    km: 0,
    count: 0,
    projects: new Set(rows.map((l) => l.project)).size,
    missing: 0,
    planned: 0,
    byStage: Object.fromEntries(Object.keys(stages).map((k) => [k, 0])),
    categories: {},
  };
  for (const l of unique(rows)) {
    const m = l.metrics;
    if (!m) {
      totals.missing++;
      continue;
    }
    totals.km += m.km;
    totals.count += m.count;
    totals.byStage[l.status] += m.km;
    totals.categories[l.category] = (totals.categories[l.category] || 0) + m.km;
    if (l.planned) totals.planned++;
  }
  return totals;
}
export function updates({ projects, components = [], layers }) {
  const seen = new Set();
  return [...projects, ...components, ...layers]
    .flatMap((l) =>
      (l.events || []).map((e) => ({
        ...e,
        project: l.project || l._id,
        path:
          l.component || (components.includes(l) ? l._id : l.project || l._id),
        name: l.name,
        verified: l.verified,
      })),
    )
    .filter((e) => {
      if (!e.corridor) return true;
      const key = e.project + "/" + e.date + "/" + e.title;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

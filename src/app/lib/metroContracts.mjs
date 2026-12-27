export const disciplines = [
  "Civil",
  "Design",
  "Track",
  "Electrical & mechanical",
  "Signalling & telecom",
  "Rolling stock",
  "Operations & maintenance",
  "Property & facilities",
];

export function lineAwards(rows, line, route) {
  const positions = new Map();
  route?.stops.forEach(([station, ...codes], index) => {
    for (const code of codes) positions.set(code, { station, index });
  });
  return rows
    .filter((r) => r.line === line || r.otherLines?.includes(line))
    .map((r) => ({
      ...r,
      line,
      category: r.category || "Civil",
      ...positions.get(r.package || "blue-branch-afcons-2009-10"),
    }))
    .sort(
      (a, b) =>
        disciplines.indexOf(a.category) - disciplines.indexOf(b.category) ||
        (a.index ?? Infinity) - (b.index ?? Infinity) ||
        (a.package || "").localeCompare(b.package || "", "en", {
          numeric: true,
        }),
    );
}

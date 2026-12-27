import awards from "../../../../data/dmrc-contracts.json";
import { metroLines } from "../../lib/metro";
import { disciplines } from "../../lib/metroContracts.mjs";

export function GET() {
  const rows = [
    [
      "Work type",
      "Package",
      "Awardee",
      "Lines",
      "Scope",
      "Award date",
      "Original INR crore",
      "Other terms or notes",
      "Source",
    ],
  ];
  for (const group of disciplines) {
    for (const c of [...awards.contracts, ...awards.unassigned]) {
      if ((c.category || "Civil") !== group) continue;
      const lines = c.line
        ? [c.line, ...(c.otherLines || [])]
            .map((path) => metroLines.get(path).name)
            .join(" / ")
        : "Line unassigned";
      rows.push([
        group,
        c.package,
        c.contractor,
        lines,
        c.scope,
        c.awarded,
        c.crore,
        c.terms || c.note,
        awards.sources[c.source] + (c.page ? "#page=" + c.page : ""),
      ]);
    }
  }
  const csv = rows
    .map((row) =>
      row
        .map((value) => '"' + String(value ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  return new Response("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="dmrc-recorded-awards.csv"',
    },
  });
}

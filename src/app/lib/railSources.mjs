// Historical NHSRCL URLs are retained in the evidence file. The authority
// migrated to an ASP.NET site with searchable archives instead of permalinks.
const authority = "https://nhsrcl.in/";
const contracts = "https://www.jttri.or.jp/dayori_16.pdf#page=62";
export function railSource(url) {
  if (!/^https:\/\/(www\.)?nhsrcl\.in\//.test(url)) return url;
  if (url.endsWith("/project/project-status") || url.includes("/media/blog/"))
    return contracts;
  if (url.includes("/media/press-release/"))
    return authority + "press-release.aspx";
  if (/\/tenders?\//.test(url))
    return authority + "active-tender.aspx?tab=tab3";
  return url;
}
export function railSourceTitle(url) {
  if (url === contracts) return "JTTRI contract table · p. 62";
  if (url === authority + "press-release.aspx") return "NHSRCL press archive";
  if (url === authority + "active-tender.aspx?tab=tab3")
    return "NHSRCL awarded tenders";
  if (url === authority + "technical-details.aspx")
    return "NHSRCL alignment drawing";
  if (url === authority + "project-overview.aspx")
    return "NHSRCL project overview";
  return url.split("/")[2];
}

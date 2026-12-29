// These dates document corridor planning. Today's package limits are a visual proxy.
const listing = {
  date: "2008-04-23",
  title:
    "Lok Sabha lists the proposed 400 km Vadodara–Mumbai expressway under NHDP VI",
  source:
    "https://eparlib.sansad.in/bitstream/123456789/2964330/1/lsd_14_13_23-04-2008.pdf#page=141",
};
const alignment = {
  date: "2010-12-01",
  title:
    "Ministry confirms NHAI alignment approval and reports Gujarat’s 1993 land reservation for Vadodara–Mumbai",
  source: "https://sansad.in/getFile/annex/221/As307.pdf?source=pqars#page=2",
};
const phaseOne = {
  date: "2013-11-14",
  title: "Vadodara–Mumbai Phase I · environmental terms of reference issued",
  source:
    "https://environmentclearance.nic.in/writereaddata/modification/previousTOR/1605201656U3UO4BAnnexure-PreviousECletter.pdf#page=1",
};
const spur = {
  date: "2015-01-31",
  title:
    "Month-end snapshot · January 2015 proposal · earlier six-lane spur towards Panvel, with different limits",
  source:
    "https://environmentclearance.nic.in/writereaddata/modification/Extension/Attach_file/0_0_09022015FOKJ5Binder_UpdatedFormI%26TOR_Spur_Final.pdf",
};
const announcement = {
  date: "2018-04-16",
  title: "Ministry announces the new Delhi–Mumbai expressway alignment",
  source: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1529279",
};
export const dmeFacts = [
  { label: "Delhi–Mumbai alignment announced", value: announcement.date },
  { label: "Gujarat land reservation for Vadodara–Mumbai", value: "1993" },
  { label: "Vadodara–Mumbai in NHDP VI", value: listing.date },
  { label: "Phase I environmental terms of reference", value: phaseOne.date },
];

export function planningHistory(code, events = []) {
  const milestones = [];
  if (/^VM-(0[1-9]|1[0-3])$/.test(code)) {
    milestones.push(listing, alignment);
    if (Number(code.slice(3)) <= 10) milestones.push(phaseOne);
  } else if (/^VM-(14|15|16|17|18-18A)$/.test(code)) {
    milestones.push(spur);
  } else if (/^DV-\d\d$/.test(code)) {
    milestones.push(announcement);
  }
  // The 2015 proposal describes an earlier spur, with different Panvel limits.
  const additions = milestones
    .filter(
      (m) => !events.some((e) => e.source === m.source && e.date === m.date),
    )
    .map((m, i) => ({
      ...m,
      ...(i === 0 && code !== "VM-18-18A" && m !== alignment && m !== phaseOne
        ? { status: "proposed" }
        : {}),
      corridor: true,
    }));
  return additions.length
    ? [...additions, ...events].sort((a, b) => a.date.localeCompare(b.date))
    : events;
}

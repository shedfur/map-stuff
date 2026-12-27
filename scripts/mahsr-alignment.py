"""Extract NHSRCL's 2021 CAD centreline and station references. Requires Shapely 2."""
import hashlib
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile

from shapely import LineString, MultiLineString, Point, line_merge
from shapely.ops import substring

source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != "2150e64f042fe0c4f841495c5a6a4e75e36f1903bb1364e6eb0e517554d024b2":
    raise ValueError("Different CAD export. Review block IDs and chainages first.")
with ZipFile(source) as archive:
    text = archive.read("doc.kml").decode()

# This drawing has 198,042 lines including lettering and depot tracks. Block
# 508B59C:1 contains just the centreline, with the arcs stored out of order.
block = text.split("[508B59C]:1</name>")[1].split("</Placemark>")[0]
pieces = []
for coords in re.findall("<coordinates>(.*?)</coordinates>", block, re.S):
    pieces.append([[round(float(z), 7) for z in xy.split(",")[:2]] for xy in coords.split()])
main = line_merge(MultiLineString(pieces))
assert main.geom_type == "LineString" and main.coords[0][1] < 19.1
markers = {}
labels = {}
for match in re.finditer("<Placemark>(.*?)</Placemark>", text, re.S):
    record = match[1]
    if "<Point>" not in record:
        continue
    name = re.search("<name>(.*?)</name>", record, re.S)
    if not name:
        continue
    name = name[1].strip()
    pos = re.search(r"<Point>.*?<coordinates>(.*?)</coordinates>", record, re.S)
    point = Point(*map(float, pos[1].strip().split(",")[:2]))
    if re.fullmatch(r"\d+\+\d{3}", name):
        # The final series starts at 508+001 and runs back to Mumbai.
        key = int(name.replace("+", ""))
        if key == 508001:
            markers.clear()
        markers[key] = point
    elif name.endswith("St"):
        labels.setdefault(name[:-2].strip(), []).append(point)

# The continuous CAD path ends near 506+700. Retain the remaining plotted
# mainline markers to 508+000. Do not extrapolate the rest of the depot.
main = LineString([*main.coords, *[markers[k].coords[0] for k in range(506800, 508001, 200)]])
data = json.loads(Path("data/mahsr.json").read_text())
distances = [0]
for limit in data["limits"][1:-1]:
    key = round(limit * 1000)
    lo = max(x for x in markers if x <= key)
    hi = min(x for x in markers if x >= key)
    a, b = (main.project(markers[x]) for x in (lo, hi))
    assert hi - lo <= 200 and main.distance(markers[lo]) < 0.0002
    distances.append(a if lo == hi else a + (b-a)*(key-lo)/(hi-lo))
distances.append(main.length)

def rounded(point):
    return [round(x, 6) for x in point]

rows = []
for part, start, end in zip(data["civil"], distances, distances[1:]):
    segment = substring(main, start, end)
    stations = {}
    for name in part["stations"]:
        anchor = min(labels[name.split()[0].split("/")[0]], key=main.distance)
        assert segment.distance(anchor) < .001
        stations[name] = rounded(segment.interpolate(segment.project(anchor)).coords[0])
    rows.append(dict(code=part["code"], stations=stations,
                     coordinates=list(map(rounded, segment.simplify(.000005).coords))))
Path("data/mahsr-line.json").write_text("[\n" + ",\n".join(json.dumps(r, separators=(",",":")) for r in rows) + "\n]\n")

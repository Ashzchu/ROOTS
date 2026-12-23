"""Generate fallback points from geoBoundaries IND ADM2 and ADM1 GeoJSON files."""
import json
import sys
import unicodedata
from pathlib import Path


def spans(polygon, y):
    crossings = sorted(
        x1 + (y-y1) * (x2-x1) / (y2-y1)
        for ring in polygon for (x1, y1), (x2, y2) in zip(ring, ring[1:])
        if (y1 > y) != (y2 > y)
    )
    return zip(crossings[::2], crossings[1::2])


def polygons(geom):
    coords = geom["coordinates"]
    return coords if geom["type"] == "MultiPolygon" else [coords]


def interior(geom):
    best = (0, 0, 0)
    for polygon in polygons(geom):
        low = min(point[1] for point in polygon[0])
        high = max(point[1] for point in polygon[0])
        for step in range(1, 32):
            y = low + (high-low) * step / 32
            for left, right in spans(polygon, y):
                best = max(best, (right-left, (left+right)/2, y))
    return best[1:]


root = Path(__file__).resolve().parents[1]
states = json.loads(Path(sys.argv[2]).read_text(encoding="utf8"))["features"]
state_polygons = []
for state in states:
    name = unicodedata.normalize("NFKD", state["properties"]["shapeName"]).encode("ascii", "ignore").decode()
    for polygon in polygons(state["geometry"]):
        xs, ys = zip(*polygon[0])
        state_polygons.append((name, polygon, min(xs), max(xs), min(ys), max(ys)))
data = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
points = []
for f in data["features"]:
    x, y = interior(f["geometry"])
    hits = sorted({name for name, polygon, left, right, bottom, top in state_polygons
                   if left < x < right and bottom < y < top
                   and any(start < x < end for start, end in spans(polygon, y))})
    if len(hits) == 1:
        points.append([hits[0], f["properties"]["shapeName"], round(y, 5), round(x, 5)])
assert any(row[:2] == ["Bihar", "Samastipur"] for row in points)
target = root/"src/map/indiaDistrictPoints.json"
target.write_text("[\n" + ",\n".join(json.dumps(row, ensure_ascii=False) for row in sorted(points))
                  + "\n]\n", encoding="utf8")
print("District points:", len(points), "/", len(data["features"]))
print(next(p for p in points if p[:2] == ["Bihar", "Samastipur"]))

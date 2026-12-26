"""Pack the tile stream emitted by india-tiles.mjs with pmtiles 3.8.2."""
import base64
import sys
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import write

tiles = []
for line in sys.stdin:
    z, x, y, data = line.split()
    tiles.append((zxy_to_tileid(int(z), int(x), int(y)), base64.b64decode(data)))
if not tiles or max(t[0] for t in tiles) < zxy_to_tileid(10, 0, 0):
    raise ValueError("Incomplete tile stream")
with write(sys.argv[1]) as writer:
    for key, tile in sorted(tiles):
        writer.write_tile(key, tile)
    writer.finalize({
        "tile_type": TileType.MVT, "tile_compression": Compression.GZIP,
        "min_lon_e7": 670000000, "max_lon_e7": 980000000,
        "min_lat_e7": 60000000, "max_lat_e7": 380000000,
        "center_lon_e7": 815000000, "center_lat_e7": 220000000, "center_zoom": 4
    }, {"name": "Survey of India · State and UT boundaries",
        "vector_layers": [{"id":"states","fields":{"name":"String"}},{"id":"india","fields":{}}]})
print(len(tiles), "tiles")

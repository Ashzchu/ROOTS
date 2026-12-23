# India district map points

The lookup contains representative interior points derived from the simplified India ADM2 boundaries in [geoBoundaries](https://www.geoboundaries.org/), release commit [9469f09](https://github.com/wmgeolab/geoBoundaries/tree/9469f09/releaseData/gbOpen/IND/ADM2). The underlying ADM2 data is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived lookup is distributed under the same license and is available alongside this note.

State labels come from the matching [India ADM1 release](https://github.com/wmgeolab/geoBoundaries/tree/9469f09/releaseData/gbOpen/IND/ADM1). The generator keeps a district only if its representative point falls in exactly one state. District points are for map navigation and do not identify specific villages or addresses.

To regenerate, run `python roots/scripts/build_india_district_points.py ADM2.geojson ADM1.geojson` using the simplified GeoJSON files from those releases.

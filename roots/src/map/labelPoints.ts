/**
 * Label anchor points for the atlas.
 *
 * Computed from the bundled Natural Earth geometry with shapely's polylabel()
 * — the point of maximum inscribed distance inside the largest polygon — so a
 * name sits in the body of the region it names rather than at a bounding-box
 * centre (which lands in the sea for concave shapes).
 *
 * Regenerate if the boundary data changes.
 */

/** Anchor point [lat, lng] per country. */
export const countryLabelPoints: Record<string, [number, number]> = {
  "Brazil": [-12.623, -49.028],
  "Canada": [58.793, -119.043],
  "China": [32.414, 109.472],
  "Ethiopia": [8.512, 38.448],
  "Georgia": [42.372, 42.541],
  "Iceland": [64.688, -18.828],
  "India": [22.36, 79.216],
  "Indonesia": [-0.952, 114.171],
  "Ireland": [53.079, -7.733],
  "Italy": [45.121, 10.858],
  "Japan": [36.823, 139.54],
  "Mexico": [23.422, -101.742],
  "Morocco": [31.929, -6.446],
  "Nigeria": [9.354, 7.269],
  "Norway": [61.53, 9.938],
  "Peru": [-12.986, -73.084],
  "Spain": [39.998, -3.455],
  "Turkey": [39.201, 33.382],
  "Vietnam": [21.699, 105.358],
};

/** Anchor point [lat, lng] per admin-1 unit, keyed `Country|State`. */
export const stateLabelPoints: Record<string, [number, number]> = {
  "Brazil|Bahia": [-12.182, -41.673],
  "Canada|Nunavut": [63.746, -98.239],
  "China|Yunnan": [24.297, 100.972],
  "Ethiopia|Amhara": [11.917, 37.857],
  "Georgia|Imereti": [42.116, 42.844],
  "Iceland|H\u00f6fu\u00f0borgarsv\u00e6\u00f0i": [64.225, -21.51],
  "India|Bihar": [25.677, 85.577],
  "India|Jharkhand": [23.495, 84.997],
  "India|Kerala": [9.833, 76.827],
  "India|Odisha": [20.889, 84.578],
  "India|Rajasthan": [26.963, 73.929],
  "India|West Bengal": [23.243, 87.788],
  "Indonesia|Bali": [-8.357, 115.218],
  "Indonesia|Yogyakarta": [-7.855, 110.365],
  "Ireland|Galway": [53.295, -9.014],
  "Italy|Bari": [40.94, 16.777],
  "Italy|Lecce": [40.16, 18.229],
  "Japan|Hokkaid\u014d": [43.436, 142.724],
  "Japan|Ky\u014dto": [35.144, 135.61],
  "Mexico|Michoac\u00e1n": [19.358, -101.789],
  "Mexico|Oaxaca": [17.0, -96.813],
  "Mexico|Puebla": [18.6, -98.142],
  "Morocco|F\u00e8s - Boulemane": [33.368, -4.467],
  "Nigeria|Kano": [11.907, 8.425],
  "Nigeria|Osun": [7.496, 4.511],
  "Norway|Finnmark": [69.595, 24.25],
  "Peru|Ayacucho": [-14.394, -74.174],
  "Peru|Cusco": [-12.62, -72.805],
  "Peru|Lima": [-12.515, -76.159],
  "Spain|Sevilla": [37.427, -5.854],
  "Turkey|Istanbul": [41.22, 28.417],
  "Turkey|Konya": [38.072, 32.447],
  "Vietnam|Th\u1eeba Thi\u00ean - Hu\u1ebf": [16.327, 107.434],
};

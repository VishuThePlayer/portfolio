// Writes src/lib/globe/land-dots.json, the only geography the visitor globe needs: an even
// sprinkle of dots over the land, each tagged with its country, and one label point per country.
//
// The source is Natural Earth's 1:50m "Admin 0 - Countries" (public domain, naturalearthdata.com).
// It is not in the repository; the output is. To regenerate, download
//   https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
// and run
//   node scripts/build-globe-data.mjs path/to/ne_50m_admin_0_countries.geojson

import { readFileSync, writeFileSync } from "node:fs";

const OUT = "src/lib/globe/land-dots.json";
/** Degrees between rows of dots, and between dots along the equator. */
const STEP = 1.6;
/** No dots on Antarctica: nobody visits from there, and it crowds the bottom of the globe. */
const SOUTH_LIMIT = -60;
const NO_COUNTRY = "_";

const source = process.argv[2];
if (!source) {
  console.error("Usage: node scripts/build-globe-data.mjs <ne_50m_admin_0_countries.geojson>");
  process.exit(1);
}

const isCode = (value) => typeof value === "string" && /^[A-Z]{2}$/.test(value);

// Natural Earth leaves ISO_A2 as "-99" for a few countries (France, Norway); the _EH column fills most in.
const codeOf = (properties) => [properties.ISO_A2_EH, properties.ISO_A2, properties.WB_A2].find(isCode) ?? NO_COUNTRY;

const countries = JSON.parse(readFileSync(source, "utf8")).features.map((feature) => {
  const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  return {
    code: codeOf(feature.properties),
    label: [feature.properties.LABEL_Y, feature.properties.LABEL_X],
    polygons: polygons.map((rings) => {
      const lons = rings[0].map((point) => point[0]);
      const lats = rings[0].map((point) => point[1]);
      return { rings, box: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] };
    }),
  };
});

// Ray casting; a point inside an odd number of rings is on land (holes are rings too).
function inRing(ring, lon, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const inPolygon = ({ rings, box }, lon, lat) =>
  lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3] && rings.filter((ring) => inRing(ring, lon, lat)).length % 2 === 1;

const countryAt = (lon, lat) => countries.find((country) => country.polygons.some((polygon) => inPolygon(polygon, lon, lat)));

// Tenths of a degree keep the file small and are far finer than a dot.
const tenths = (degrees) => Math.round(degrees * 10);

/** code -> flat list of [lat, lon, lat, lon, ...] in tenths of a degree. */
const dots = {};
let total = 0;
for (let lat = SOUTH_LIMIT + STEP / 2; lat < 84; lat += STEP) {
  // Fewer dots per row towards the poles, so they stay evenly spaced on the sphere.
  const perRow = Math.max(1, Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP));
  for (let index = 0; index < perRow; index++) {
    const lon = -180 + ((index + 0.5) * 360) / perRow;
    const country = countryAt(lon, lat);
    if (!country) continue;
    (dots[country.code] ??= []).push(tenths(lat), tenths(lon));
    total++;
  }
}

/** code -> [lat, lon] in tenths of a degree: where a marker for the country goes. */
const labels = {};
for (const country of countries) {
  if (country.code === NO_COUNTRY || !Number.isFinite(country.label[0])) continue;
  labels[country.code] = country.label.map(tenths);
  // Countries too small to catch a dot of the grid still get one, at their label point.
  if (!dots[country.code]) {
    dots[country.code] = labels[country.code];
    total++;
  }
}

const sorted = (record) => Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

writeFileSync(
  OUT,
  JSON.stringify({
    source: "Natural Earth 1:50m Admin 0 - Countries, public domain, naturalearthdata.com",
    labels: sorted(labels),
    dots: sorted(dots),
  }) + "\n",
);
console.log(`${OUT}: ${total} dots, ${Object.keys(labels).length} countries.`);

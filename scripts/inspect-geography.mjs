import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const catalogue = JSON.parse(
  gunzipSync(readFileSync("/tmp/tr1fm-catalogue.normalized.json.gz")),
);

const stations = catalogue.stations;

const withCoordinates = stations.filter((s) => s.location !== null);

const countryOnly = stations.filter(
  (s) => s.location === null && s.countryCode,
);

const unlocated = stations.filter((s) => s.location === null && !s.countryCode);

console.table({
  totalStations: stations.length,
  preciseCoordinates: withCoordinates.length,
  countryOnly: countryOnly.length,
  unlocated: unlocated.length,
  zeroCoordinates: stations.filter(
    (s) => s.location?.latitude === 0 && s.location?.longitude === 0,
  ).length,
});

const counts = {};

for (const station of countryOnly) {
  counts[station.countryCode] = (counts[station.countryCode] ?? 0) + 1;
}

console.log("\nCountries without precise coordinates:");

console.table(
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([country, count]) => ({
      country,
      count,
    })),
);

console.log("\nExamples of unlocated stations:");

console.table(
  unlocated.slice(0, 15).map((s) => ({
    name: s.name,
    country: s.country,
    tags: s.tags.join(", ").slice(0, 80),
  })),
);

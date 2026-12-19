import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { normalizeStations } from "../src/services/stationNormalizer.ts";

const rawFile = readFileSync("/tmp/tr1fm-catalogue.json");
const raw = JSON.parse(rawFile);

const start = performance.now();

const stations = [
  ...new Map(
    normalizeStations(raw).map((station) => [station.id, station]),
  ).values(),
];

const normalizationTime = performance.now() - start;

const serialized = JSON.stringify(stations);

const megabytes = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

console.table({
  originalStations: raw.length,
  uniqueNormalizedStations: stations.length,
  rejectedOrDuplicate: raw.length - stations.length,
  healthyStations: stations.filter((s) => s.lastCheckOk === true).length,
  withCoordinates: stations.filter((s) => s.location !== null).length,
  withoutCoordinates: stations.filter((s) => s.location === null).length,
  countries: new Set(stations.map((s) => s.countryCode).filter(Boolean)).size,
  rawSize: megabytes(rawFile.length),
  normalizedSize: megabytes(Buffer.byteLength(serialized)),
  compressedSize: megabytes(gzipSync(serialized).length),
  normalizationTime: `${normalizationTime.toFixed(2)}ms`,
});

const searchStart = performance.now();

const results = stations.filter(
  (station) =>
    station.tags.some((tag) => tag.toLowerCase().includes("jazz")) &&
    (station.bitrateKbps ?? 0) >= 128 &&
    station.lastCheckOk === true,
);

console.log("Jazz stations:", results.length);
console.log(
  "Search time:",
  `${(performance.now() - searchStart).toFixed(2)}ms`,
);

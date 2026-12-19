import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { searchCatalogue } from "../netlify/lib/catalogue.ts";
import { buildSearchParams } from "../netlify/lib/radioBrowser.ts";

const query = process.argv[2] ?? "tag=jazz&bitrateMin=128&limit=10";

const loadStart = performance.now();

const compressed = readFileSync("/tmp/tr1fm-catalogue.normalized.json.gz");

const catalogue = JSON.parse(gunzipSync(compressed).toString("utf8"));

console.log(
  "Catalogue load:",
  `${(performance.now() - loadStart).toFixed(2)}ms`,
);

const params = buildSearchParams(new URLSearchParams(query));
const searchStart = performance.now();

const result = searchCatalogue(catalogue, params);

console.log(
  "Search time:",
  `${(performance.now() - searchStart).toFixed(2)}ms`,
);

console.log("Matching stations:", result.total);
console.log("More results:", result.hasMore);

console.table(
  result.stations.map((station) => ({
    name: station.name.slice(0, 65),
    country: station.country,
    bitrate: station.bitrateKbps,
    codec: station.codec,
  })),
);

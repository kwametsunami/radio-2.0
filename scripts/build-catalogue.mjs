import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createCatalogue } from "../netlify/lib/catalogue.ts";

const raw = JSON.parse(readFileSync("/tmp/tr1fm-catalogue.json", "utf8"));

const catalogue = createCatalogue(raw);

if (catalogue.stations.length < 50000) {
  throw new Error("Catalogue contains unexpectedly few stations");
}

const compressed = gzipSync(JSON.stringify(catalogue));

writeFileSync("/tmp/tr1fm-catalogue.normalized.json.gz", compressed);

console.table({
  stations: catalogue.stations.length,
  generatedAt: catalogue.generatedAt,
  compressedSizeMB: (compressed.length / 1024 / 1024).toFixed(2),
  output: "/tmp/tr1fm-catalogue.normalized.json.gz",
});

import { readFile } from "node:fs/promises";
import { createCatalogueLoader } from "../netlify/lib/catalogueStore.ts";
import { createStationHandler } from "../netlify/functions/stations.ts";

let storageReads = 0;

const loadLocalCatalogue = createCatalogueLoader(async () => {
  storageReads++;

  return {
    etag: "local-test",
    data: await readFile("/tmp/tr1fm-downloaded.json.gz"),
  };
});

const handler = createStationHandler(loadLocalCatalogue);

for (const query of [
  "tag=jazz&bitrateMin=128&limit=10",
  "countrycode=GH&limit=10",
  "name=KEXP&limit=10",
]) {
  const start = performance.now();

  const response = await handler(
    new Request(`http://localhost/stations?${query}`),
  );

  const result = await response.json();

  console.table({
    query,
    status: response.status,
    source: result.source,
    total: result.total,
    returned: result.stations?.length,
    elapsedMs: Math.round(performance.now() - start),
    storageReads,
  });
}

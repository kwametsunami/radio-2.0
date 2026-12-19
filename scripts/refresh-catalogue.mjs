import { Resolver } from "node:dns/promises";
import { gzipSync, gunzipSync } from "node:zlib";
import { getStore } from "@netlify/blobs";
import { createCatalogue } from "../netlify/lib/catalogue.ts";

const siteID = process.env.NETLIFY_SITE_ID;
const token = process.env.NETLIFY_AUTH_TOKEN;
const publish = process.argv.includes("--publish");

const key = "catalogue.json.gz";

if (!siteID || !token) {
  throw new Error("Missing Netlify credentials");
}

const store = getStore("radio-catalogue", {
  siteID,
  token,
});

async function discoverMirrors() {
  const resolver = new Resolver({
    timeout: 2000,
    tries: 1,
  });

  try {
    const records = await resolver.resolveSrv("_api._tcp.radio-browser.info");

    const mirrors = records
      .map((record) => record.name.toLowerCase().replace(/\.$/, ""))
      .filter((name) => /^[a-z0-9-]+\.api\.radio-browser\.info$/.test(name));

    return [...new Set([...mirrors, "de1.api.radio-browser.info"])];
  } catch {
    return ["de1.api.radio-browser.info"];
  }
}

function validateCatalogue(previous, candidate) {
  const previousCount = previous.stations.length;
  const candidateCount = candidate.stations.length;

  const previousHealthy = previous.stations.filter(
    (station) => station.lastCheckOk,
  ).length;

  const candidateHealthy = candidate.stations.filter(
    (station) => station.lastCheckOk,
  ).length;

  if (candidateCount < 50000 || candidateCount < previousCount * 0.9) {
    throw new Error("Catalogue station count dropped unexpectedly");
  }

  if (candidateHealthy < previousHealthy * 0.9) {
    throw new Error("Healthy station count dropped unexpectedly");
  }
}

async function downloadCatalogue(previous) {
  const mirrors = await discoverMirrors();

  const attempts =
    mirrors.length === 1 ? [mirrors[0], mirrors[0]] : mirrors.slice(0, 3);

  for (const mirror of attempts) {
    try {
      console.log(`Downloading catalogue from ${mirror}`);

      const response = await fetch(
        `https://${mirror}/json/stations?limit=100000`,
        {
          headers: {
            "User-Agent": "TR-1-FM/2.0",
            Accept: "application/json",
          },
          redirect: "error",
          signal: AbortSignal.timeout(120000),
        },
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const raw = await response.json();

      if (!Array.isArray(raw) || raw.length >= 100000) {
        throw new Error("Invalid or potentially truncated catalogue");
      }

      const catalogue = createCatalogue(raw);

      validateCatalogue(previous, catalogue);

      return catalogue;
    } catch (error) {
      console.warn(`Refresh failed on ${mirror}: ${error.message}`);
    }
  }

  throw new Error("All catalogue download attempts failed");
}

const startedAt = performance.now();

const existing = await store.getWithMetadata(key, {
  type: "arrayBuffer",
  consistency: "strong",
});

if (!existing?.data || !existing.etag) {
  throw new Error("Could not retrieve existing catalogue");
}

const previous = JSON.parse(
  gunzipSync(Buffer.from(existing.data)).toString("utf8"),
);

if (
  previous.schemaVersion !== 1 ||
  !Array.isArray(previous.stations) ||
  previous.stations.length === 0
) {
  throw new Error("Existing catalogue is invalid");
}

const catalogue = await downloadCatalogue(previous);

const compressed = gzipSync(JSON.stringify(catalogue));

console.table({
  previousStations: previous.stations.length,
  updatedStations: catalogue.stations.length,
  stationCountChange: catalogue.stations.length - previous.stations.length,
  compressedSizeMB: (compressed.length / 1024 ** 2).toFixed(2),
  generatedAt: catalogue.generatedAt,
  validation: "PASSED",
  mode: publish ? "PUBLISH" : "DRY RUN",
});

if (publish) {
  const result = await store.set(key, new Blob([compressed]), {
    onlyIfMatch: existing.etag,
    metadata: {
      generatedAt: catalogue.generatedAt,
      stationCount: catalogue.stations.length,
      schemaVersion: catalogue.schemaVersion,
    },
  });

  if (!result.modified) {
    throw new Error("Catalogue changed during refresh. Update cancelled.");
  }

  console.log("Catalogue successfully published.");
  console.log(`New ETag: ${result.etag}`);
} else {
  console.log("Dry run completed. Existing catalogue unchanged.");
}

console.log(
  `Total time: ${((performance.now() - startedAt) / 1000).toFixed(2)}s`,
);

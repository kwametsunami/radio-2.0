import { getStore } from "@netlify/blobs";
import { gunzipSync } from "node:zlib";
import type { Catalogue } from "./catalogue.ts";

type Snapshot = {
  etag: string | undefined;
  data: Uint8Array | null;
};

type SnapshotReader = (etag?: string) => Promise<Snapshot | null>;

export const createCatalogueLoader = (
  readSnapshot: SnapshotReader,
  ttlMs = 10 * 60 * 1000,
) => {
  let cachedCatalogue: Catalogue | null = null;
  let cachedEtag: string | undefined;
  let expiresAt = 0;
  let inFlight: Promise<Catalogue> | null = null;

  const refresh = async (): Promise<Catalogue> => {
    try {
      const entry = await readSnapshot(cachedEtag);

      if (!entry) {
        throw new Error("Catalogue not found");
      }

      if (entry.data === null) {
        if (!cachedCatalogue || !cachedEtag || entry.etag !== cachedEtag) {
          throw new Error("Invalid catalogue cache response");
        }

        expiresAt = Date.now() + ttlMs;

        return cachedCatalogue;
      }

      const decoded = gunzipSync(entry.data).toString("utf8");
      const catalogue: Catalogue = JSON.parse(decoded);

      if (
        catalogue.schemaVersion !== 1 ||
        typeof catalogue.generatedAt !== "string" ||
        !Array.isArray(catalogue.stations) ||
        catalogue.stations.length === 0
      ) {
        throw new Error("Invalid catalogue snapshot");
      }

      cachedCatalogue = catalogue;
      cachedEtag = entry.etag;
      expiresAt = Date.now() + ttlMs;

      return catalogue;
    } catch (error) {
      if (cachedCatalogue) {
        console.warn("Using cached catalogue:", error);

        expiresAt = Date.now() + Math.min(ttlMs, 30000);

        return cachedCatalogue;
      }

      throw error;
    }
  };

  return async (): Promise<Catalogue> => {
    if (cachedCatalogue && Date.now() < expiresAt) {
      return cachedCatalogue;
    }

    if (!inFlight) {
      inFlight = refresh().finally(() => {
        inFlight = null;
      });
    }

    return inFlight;
  };
};

export const loadCatalogue = createCatalogueLoader(async (etag) => {
  const store = getStore("radio-catalogue");

  const entry = await store.getWithMetadata("catalogue.json.gz", {
    type: "arrayBuffer",
    consistency: "strong",
    etag,
  });

  if (!entry) return null;

  return {
    etag: entry.data === null ? (entry.etag ?? etag) : entry.etag,
    data: entry.data === null ? null : new Uint8Array(entry.data),
  };
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { createCatalogueLoader } from "../netlify/lib/catalogueStore.ts";
import { createCatalogue } from "../netlify/lib/catalogue.ts";

const catalogue = createCatalogue([
  {
    stationuuid: "test-station",
    name: "Test Radio",
    url: "https://example.com/stream.mp3",
    lastcheckok: 1,
  },
]);

const compressed = gzipSync(JSON.stringify(catalogue));

test("reuses the loaded catalogue", async () => {
  let reads = 0;

  const load = createCatalogueLoader(async () => {
    reads++;
    return { etag: "v1", data: compressed };
  });

  await load();
  await load();
  await load();

  assert.equal(reads, 1);
});

test("shares concurrent catalogue requests", async () => {
  let reads = 0;

  const load = createCatalogueLoader(async () => {
    reads++;
    return { etag: "v1", data: compressed };
  });

  await Promise.all([load(), load(), load()]);

  assert.equal(reads, 1);
});

test("reuses catalogue when ETag is unchanged", async () => {
  let reads = 0;

  const load = createCatalogueLoader(async (etag) => {
    reads++;

    if (etag === "v1") {
      return { etag: "v1", data: null };
    }

    return { etag: "v1", data: compressed };
  }, 0);

  const first = await load();
  const second = await load();

  assert.equal(reads, 2);
  assert.strictEqual(first, second);
});

test("accepts snapshots without an ETag", async () => {
  const load = createCatalogueLoader(async () => ({
    etag: undefined,
    data: compressed,
  }));

  const result = await load();

  assert.equal(result.stations.length, 1);
});

test("retains catalogue when storage fails", async () => {
  let reads = 0;

  const load = createCatalogueLoader(async () => {
    reads++;

    if (reads > 1) {
      throw new Error("Storage unavailable");
    }

    return { etag: "v1", data: compressed };
  }, 0);

  const first = await load();
  const second = await load();

  assert.strictEqual(first, second);
});

test("rejects corrupted catalogue on initial load", async () => {
  const load = createCatalogueLoader(async () => ({
    etag: "v1",
    data: Buffer.from("invalid gzip data"),
  }));

  await assert.rejects(() => load());
});

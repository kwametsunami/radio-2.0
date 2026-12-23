import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { isIP } from "node:net";
import { chromium } from "playwright";
import { getStreamHost, getPlaybackEvidence } from "./lib/playback-report.mjs";

const CATALOGUE_FILE =
  process.env.RADIO_CATALOGUE_FILE ?? "/tmp/tr1fm-catalogue.normalized.json.gz";

const TEST_ORIGIN = "https://tr1fm-diagnostics.test/";
const CONNECTION_TIMEOUT = 20000;
const PLAYBACK_DURATION = 3;
const PLAYBACK_TIMEOUT = 10000;

const args = process.argv.slice(2);

const nameFilter = args
  .find((arg) => arg.startsWith("--name="))
  ?.slice("--name=".length)
  .trim()
  .toLowerCase();

const count = Number(
  args.find((arg) => arg.startsWith("--count="))?.split("=")[1] ?? 100,
);

const reusePath = args
  .find((arg) => arg.startsWith("--reuse="))
  ?.slice("--reuse=".length);

if (!Number.isInteger(count) || count < 1 || count > 100) {
  throw new Error("Sample size must be between 1 and 100.");
}

function isEligibleUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");

    return (
      ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      host.includes(".") &&
      !isIP(host) &&
      ![".localhost", ".local", ".internal", ".test"].some((suffix) =>
        host.endsWith(suffix),
      )
    );
  } catch {
    return false;
  }
}

function hash(value) {
  let result = 2166136261;

  for (let i = 0; i < value.length; i++) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }

  return result >>> 0;
}

function createSample(stations) {
  const seen = new Set();

  const eligible = [...stations]
    .sort((a, b) => (b.clickCount ?? 0) - (a.clickCount ?? 0))
    .filter((station) => {
      if (
        station.lastCheckOk !== true ||
        !isEligibleUrl(station.streamUrl) ||
        seen.has(station.streamUrl)
      ) {
        return false;
      }

      seen.add(station.streamUrl);
      return true;
    });

  const popularCount = Math.ceil(count * 0.2);

  const popular = eligible.slice(0, popularCount);

  const discovery = eligible
    .slice(popularCount)
    .sort(
      (a, b) =>
        hash(`tr1fm-baseline-v1:${a.id}`) - hash(`tr1fm-baseline-v1:${b.id}`),
    )
    .slice(0, count - popular.length);

  return [
    ...popular.map((station) => ({
      ...station,
      cohort: "popular",
    })),
    ...discovery.map((station) => ({
      ...station,
      cohort: "discovery",
    })),
  ].map((station) => ({
    id: station.id,
    name: station.name,
    streamUrl: station.streamUrl,
    countryCode: station.countryCode,
    codec: station.codec ?? "Unknown",
    bitrateKbps: station.bitrateKbps,
    isHls: station.isHls,
    cohort: station.cohort,
    protocol: new URL(station.streamUrl).protocol,
  }));
}

const catalogue = reusePath
  ? null
  : JSON.parse(gunzipSync(readFileSync(CATALOGUE_FILE)).toString("utf8"));

const previousReport = reusePath
  ? JSON.parse(readFileSync(reusePath, "utf8"))
  : null;

if (reusePath && nameFilter) {
  throw new Error("Use either --reuse or --name, not both.");
}

const sample = previousReport
  ? previousReport.sample
  : createSample(
      catalogue.stations.filter(
        (station) =>
          !nameFilter || station.name.toLowerCase().includes(nameFilter),
      ),
    );

if (
  !Array.isArray(sample) ||
  sample.length < 1 ||
  sample.length > 100 ||
  sample.some((station) => !isEligibleUrl(station.streamUrl))
) {
  throw new Error("Invalid station sample.");
}

async function diagnoseStation(context, station) {
  const page = await context.newPage();

  const responses = [];
  const networkErrors = [];

  page.on("response", (response) => {
    if (response.request().resourceType() !== "media") return;

    responses.push({
      host: getStreamHost(response.url()),
      status: response.status(),
    });
  });

  page.on("requestfailed", (request) => {
    if (request.resourceType() !== "media") return;

    const error = request.failure()?.errorText ?? "unknown";

    if (error === "net::ERR_ABORTED") return;

    networkErrors.push({
      host: getStreamHost(request.url()),
      error,
    });
  });

  try {
    await page.route(TEST_ORIGIN, (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `
          <!doctype html>
          <html>
            <head>
              <title>TR-1 FM Playback Diagnostics</title>
            </head>
            <body>
              <button id="start">Test stream</button>
              <audio id="radio" preload="none" muted></audio>
            </body>
          </html>
        `,
      }),
    );

    await page.goto(TEST_ORIGIN);

    await page.evaluate(
      ({ url, connectionTimeout, playbackDuration, playbackTimeout }) => {
        const audio = document.querySelector("#radio");
        const button = document.querySelector("#start");

        window.probeResult = new Promise((resolve) => {
          button.addEventListener(
            "click",
            () => {
              const startedAt = performance.now();

              let connectedAt = null;
              let initialTime = null;
              let timer = null;
              let finished = false;

              const errorCodes = {
                1: "aborted",
                2: "network-error",
                3: "decode-error",
                4: "source-not-supported",
              };

              function finish(outcome, detail = null) {
                if (finished) return;

                finished = true;
                clearInterval(timer);

                const result = {
                  outcome,
                  detail,
                  mediaErrorCode: audio.error?.code ?? null,
                  mediaErrorMessage: audio.error?.message ?? null,
                  connectionMs:
                    connectedAt === null
                      ? null
                      : Math.round(connectedAt - startedAt),
                  totalMs: Math.round(performance.now() - startedAt),
                  secureContext: window.isSecureContext,
                };

                audio.pause();
                audio.removeAttribute("src");
                audio.load();

                resolve(result);
              }

              audio.addEventListener("playing", () => {
                if (connectedAt === null) {
                  connectedAt = performance.now();
                  initialTime = audio.currentTime;
                }
              });

              audio.addEventListener("error", () => {
                const code = audio.error?.code;

                finish(errorCodes[code] ?? "media-error");
              });

              audio.addEventListener("ended", () => {
                finish("disconnected");
              });

              timer = setInterval(() => {
                const now = performance.now();

                if (connectedAt === null) {
                  if (now - startedAt >= connectionTimeout) {
                    finish("connection-timeout");
                  }

                  return;
                }

                const progressed = audio.currentTime - initialTime;

                if (
                  progressed >= playbackDuration &&
                  now - connectedAt >= playbackDuration * 1000 &&
                  !audio.paused
                ) {
                  finish("success");
                  return;
                }

                if (now - connectedAt >= playbackTimeout) {
                  finish("playback-stalled");
                }
              }, 200);

              audio.src = url;
              audio.load();

              audio.play().catch((error) => {
                const code = audio.error?.code;

                finish(
                  errorCodes[code] ??
                    (error.name === "NotAllowedError"
                      ? "autoplay-blocked"
                      : "play-rejected"),
                  error.message,
                );
              });
            },
            { once: true },
          );
        });
      },
      {
        url: station.streamUrl,
        connectionTimeout: CONNECTION_TIMEOUT,
        playbackDuration: PLAYBACK_DURATION,
        playbackTimeout: PLAYBACK_TIMEOUT,
      },
    );

    await page.locator("#start").click();

    const result = await page.evaluate(() => window.probeResult);

    return {
      ...result,
      streamHost: getStreamHost(station.streamUrl),
      ...getPlaybackEvidence(result.outcome, responses, networkErrors),
    };
  } finally {
    await page.close();
  }
}

function summarize(results, field) {
  const groups = new Map();

  for (const result of results) {
    const key = String(result[field] ?? "Unknown");

    if (!groups.has(key)) {
      groups.set(key, {
        group: key,
        tested: 0,
        successful: 0,
        failed: 0,
      });
    }

    const group = groups.get(key);

    group.tested++;

    if (result.outcome === "success") {
      group.successful++;
    } else {
      group.failed++;
    }
  }

  return [...groups.values()].map((group) => ({
    ...group,
    successRate: `${((group.successful / group.tested) * 100).toFixed(1)}%`,
  }));
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
});

const results = [];
const browserVersion = browser.version();
const startedAt = new Date().toISOString();

try {
  const context = await browser.newContext();

  console.log(`\nTR-1 FM Playback Diagnostics`);
  console.log(`Browser: Chrome ${browserVersion}`);
  console.log(`Testing ${sample.length} stations sequentially.\n`);

  for (const [index, station] of sample.entries()) {
    const result = await diagnoseStation(context, station);

    results.push({
      ...station,
      ...result,
    });

    const indicator = result.outcome === "success" ? "✓" : "✗";

    console.log(
      `[${index + 1}/${sample.length}] ${indicator} ` +
        `${station.name.slice(0, 50)} | ` +
        `${station.codec} | ` +
        `${result.failureCategory ?? result.outcome} | ` +
        `${result.httpStatus ?? "-"} | ` +
        `${result.connectionMs ?? result.totalMs}ms`,
    );
  }
} finally {
  await browser.close();
}

const successful = results.filter((result) => result.outcome === "success");

const failed = results.filter((result) => result.outcome !== "success");

const averageConnectionMs = successful.length
  ? Math.round(
      successful.reduce((total, result) => total + result.connectionMs, 0) /
        successful.length,
    )
  : null;

const summary = {
  tested: results.length,
  successful: successful.length,
  failed: failed.length,
  successRate: `${((successful.length / results.length) * 100).toFixed(1)}%`,
  averageConnectionMs,
};

console.log("\nOverall results");
console.table(summary);

console.log("\nBy codec");
console.table(summarize(results, "codec"));

console.log("\nBy protocol");
console.table(summarize(results, "protocol"));

console.log("\nBy HLS");
console.table(summarize(results, "isHls"));

console.log("\nBy discovery cohort");
console.table(summarize(results, "cohort"));

console.log("\nFailure categories");
console.table(
  Object.entries(
    failed.reduce((counts, result) => {
      const category = result.failureCategory ?? result.outcome;

      counts[category] = (counts[category] ?? 0) + 1;
      return counts;
    }, {}),
  ).map(([reason, count]) => ({ reason, count })),
);

const report = {
  mode: "native-audio",
  browserVersion,
  startedAt,
  completedAt: new Date().toISOString(),
  catalogueUpdatedAt:
    catalogue?.generatedAt ?? previousReport?.catalogueUpdatedAt ?? null,
  configuration: {
    connectionTimeout: CONNECTION_TIMEOUT,
    playbackDuration: PLAYBACK_DURATION,
    playbackTimeout: PLAYBACK_TIMEOUT,
    testOrigin: TEST_ORIGIN,
  },
  summary,
  sample,
  results,
  byStreamingHost: summarize(results, "streamHost"),
};

const reportPath = `/tmp/tr1fm-playback-${Date.now()}.json`;

writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(`\nReport saved to ${reportPath}`);

console.log("\nBy streaming host");
console.table(
  summarize(results, "streamHost")
    .sort((a, b) => b.failed - a.failed)
    .slice(0, 20),
);

console.log("\nObserved HTTP errors");

console.table(
  Object.entries(
    results.reduce((counts, result) => {
      if (result.outcome !== "success" && result.httpStatus !== null) {
        const status = result.httpStatus;

        counts[status] = (counts[status] ?? 0) + 1;
      }

      return counts;
    }, {}),
  ).map(([status, count]) => ({
    status: Number(status),
    count,
  })),
);

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

import { gunzipSync } from "node:zlib";
import { homedir } from "node:os";
import { join } from "node:path";
import { isIP } from "node:net";
import { chromium } from "playwright";

const CATALOGUE_FILE =
  process.env.RADIO_CATALOGUE_FILE ?? "/tmp/tr1fm-catalogue.normalized.json.gz";

const REPORT_DIRECTORY = join(homedir(), "Documents", "tr1fm-diagnostics");

const TEST_URL = "http://localhost:3000/playback-diagnostics.html";

const STARTUP_TIMEOUT = 35000;
const TOTAL_TIMEOUT = 45000;
const PLAYBACK_DURATION = 3;

const args = process.argv.slice(2);

const baselinePath =
  args.find((arg) => arg.startsWith("--reuse="))?.slice("--reuse=".length) ??
  join(REPORT_DIRECTORY, "native-baseline.json");

const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));

const limit = Number(
  args.find((arg) => arg.startsWith("--limit="))?.split("=")[1] ??
    baseline.sample.length,
);

if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
  throw new Error("Invalid sample size.");
}

const catalogue = JSON.parse(
  gunzipSync(readFileSync(CATALOGUE_FILE)).toString("utf8"),
);

const stationMap = new Map(
  catalogue.stations.map((station) => [station.id, station]),
);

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

const sample = baseline.sample.slice(0, limit).map((entry) => {
  const station = stationMap.get(entry.id);

  if (!station || station.streamUrl !== entry.streamUrl) {
    throw new Error(`Original catalogue entry has changed: ${entry.name}`);
  }

  if (!isEligibleUrl(station.streamUrl)) {
    throw new Error("Invalid primary stream URL.");
  }

  return {
    ...station,
    originalStreamUrl: isEligibleUrl(station.originalStreamUrl)
      ? station.originalStreamUrl
      : null,
    cohort: entry.cohort,
  };
});

if (!sample.length) {
  throw new Error("No stations available for comparison.");
}

mkdirSync(REPORT_DIRECTORY, { recursive: true });

const reportPath = join(REPORT_DIRECTORY, `comparison-${Date.now()}.json`);

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
});

const report = {
  browserVersion: browser.version(),
  startedAt: new Date().toISOString(),
  catalogueUpdatedAt: catalogue.generatedAt,
  configuration: {
    startupTimeout: STARTUP_TIMEOUT,
    totalTimeout: TOTAL_TIMEOUT,
    playbackDuration: PLAYBACK_DURATION,
    testUrl: TEST_URL,
  },
  complete: false,
  sample,
  results: [],
};

function saveReport() {
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
}

saveReport();

async function testPlayback(station, mode) {
  const context = await browser.newContext();

  try {
    const page = await context.newPage();

    await page.addInitScript((stationData) => {
      window.__diagnosticStation = stationData;
    }, station);

    await page.goto(`${TEST_URL}?mode=${mode}`);

    await page.locator("#start").waitFor();

    await page.evaluate(
      ({ startupTimeout, totalTimeout, playbackDuration }) => {
        const audio = document.querySelector("audio");
        const button = document.querySelector("#start");

        const statusElement = document.querySelector(
          '[data-testid="playback-status"]',
        );

        window.__comparisonResult = new Promise((resolve) => {
          button.addEventListener(
            "click",
            () => {
              const startedAt = performance.now();

              let connectedAt = null;
              let segmentStartedAt = null;
              let initialMediaTime = null;

              function resetSegment() {
                segmentStartedAt = null;
                initialMediaTime = null;
              }

              audio.addEventListener("playing", () => {
                const now = performance.now();

                connectedAt ??= now;
                segmentStartedAt = now;
                initialMediaTime = audio.currentTime;
              });

              audio.addEventListener("waiting", resetSegment);
              audio.addEventListener("pause", resetSegment);
              audio.addEventListener("error", resetSegment);
              audio.addEventListener("ended", resetSegment);

              function finish(outcome) {
                clearInterval(timer);

                resolve({
                  outcome,
                  detail:
                    statusElement.dataset.error || audio.error?.message || null,
                  mediaErrorCode: audio.error?.code ?? null,
                  connectionMs:
                    connectedAt === null
                      ? null
                      : Math.round(connectedAt - startedAt),
                  totalMs: Math.round(performance.now() - startedAt),
                });
              }

              const timer = setInterval(() => {
                const now = performance.now();
                const elapsed = now - startedAt;
                const status = statusElement.dataset.status;

                if (status === "error") {
                  finish("playback-error");
                  return;
                }

                if (
                  segmentStartedAt !== null &&
                  initialMediaTime !== null &&
                  status === "playing" &&
                  !audio.paused &&
                  now - segmentStartedAt >= playbackDuration * 1000 &&
                  audio.currentTime - initialMediaTime >= playbackDuration
                ) {
                  finish("success");
                  return;
                }

                if (connectedAt === null && elapsed >= startupTimeout) {
                  finish("connection-timeout");
                  return;
                }

                if (elapsed >= totalTimeout) {
                  finish("playback-stalled");
                }
              }, 200);
            },
            { once: true, capture: true },
          );
        });
      },
      {
        startupTimeout: STARTUP_TIMEOUT,
        totalTimeout: TOTAL_TIMEOUT,
        playbackDuration: PLAYBACK_DURATION,
      },
    );

    await page.locator("#start").click();

    return await page.evaluate(() => window.__comparisonResult);
  } finally {
    await context.close();
  }
}

function summarize(results, mode) {
  const tested = results.filter((result) => result.mode === mode);

  const successful = tested.filter((result) => result.outcome === "success");

  return {
    mode,
    tested: tested.length,
    successful: successful.length,
    failed: tested.length - successful.length,
    successRate: tested.length
      ? `${((successful.length / tested.length) * 100).toFixed(1)}%`
      : null,
    averageConnectionMs: successful.length
      ? Math.round(
          successful.reduce((sum, result) => sum + result.connectionMs, 0) /
            successful.length,
        )
      : null,
  };
}

try {
  console.log("\nTR-1 FM Comparative Diagnostics");
  console.log(`Chrome ${report.browserVersion}`);
  console.log(`Testing ${sample.length} stations in both modes.`);
  console.log(`Saving progress to ${reportPath}\n`);

  for (const [index, station] of sample.entries()) {
    const modes = index % 2 === 0 ? ["native", "engine"] : ["engine", "native"];

    for (const mode of modes) {
      const result = await testPlayback(station, mode);

      report.results.push({
        stationId: station.id,
        stationName: station.name,
        codec: station.codec,
        isHls: station.isHls,
        mode,
        ...result,
      });

      saveReport();

      const indicator = result.outcome === "success" ? "✓" : "✗";

      console.log(
        `[${index + 1}/${sample.length}] ` +
          `${mode.toUpperCase()} | ${indicator} ` +
          `${station.name.slice(0, 45)} | ` +
          `${result.outcome} | ` +
          `${result.connectionMs ?? result.totalMs}ms`,
      );
    }
  }

  report.complete = true;
} finally {
  report.completedAt = new Date().toISOString();

  report.summary = [
    summarize(report.results, "native"),
    summarize(report.results, "engine"),
  ];

  saveReport();

  await browser.close();

  console.log("\nPlayback comparison");
  console.table(report.summary);

  console.log(`\nReport saved to ${reportPath}`);
}

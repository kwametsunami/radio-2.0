import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createStationHandler } from "../netlify/functions/stations.ts";

export function localStationApi() {
  let handler;

  return {
    name: "tr1fm-local-station-api",
    apply: "serve",

    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");

        if (url.pathname !== "/.netlify/functions/stations") {
          return next();
        }

        try {
          if (!handler) {
            const path =
              process.env.RADIO_CATALOGUE_FILE ??
              "/tmp/tr1fm-catalogue.normalized.json.gz";

            const catalogue = JSON.parse(
              gunzipSync(readFileSync(path)).toString("utf8"),
            );

            if (
              catalogue.schemaVersion !== 1 ||
              !Array.isArray(catalogue.stations) ||
              catalogue.stations.length === 0
            ) {
              throw new Error("Invalid local catalogue");
            }

            handler = createStationHandler(async () => catalogue);

            console.log(
              `[TR-1 FM] Local catalogue loaded: ${catalogue.stations.length} stations`,
            );
          }

          const response = await handler(
            new Request(url, {
              method: req.method ?? "GET",
            }),
          );

          res.statusCode = response.status;

          response.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });

          res.end(await response.text());
        } catch (error) {
          console.error("[TR-1 FM] Local API error:", error);

          res.statusCode = 503;
          res.setHeader("Content-Type", "application/json");

          res.end(
            JSON.stringify({
              error: "Local station catalogue unavailable",
            }),
          );
        }
      });
    },
  };
}

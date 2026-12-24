import { buildSearchParams, searchStations } from "../lib/radioBrowser.ts";

import { searchCatalogue, findCatalogueStation } from "../lib/catalogue.ts";

import { searchCatalogueGeography } from "../lib/catalogueGeography.ts";

import { loadCatalogue } from "../lib/catalogueStore.ts";

import type { Catalogue } from "../lib/catalogue.ts";

export const createStationHandler = (
  getCatalogue: () => Promise<Catalogue> = loadCatalogue,
) => {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "GET") {
      return Response.json(
        { error: "Method not allowed" },
        {
          status: 405,
          headers: { Allow: "GET" },
        },
      );
    }

    let params: URLSearchParams;
    let view: string;
    let stationId: string | null = null;

    try {
      const url = new URL(request.url);

      view = url.searchParams.get("view") ?? "stations";

      if (view !== "stations" && view !== "geography" && view !== "station") {
        throw new Error("Invalid discovery view");
      }

      stationId = url.searchParams.get("id");

      if (view === "station" && (!stationId || stationId.length > 128)) {
        throw new Error("Invalid station ID");
      }

      params = buildSearchParams(url.searchParams);
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Invalid search parameters",
        },
        { status: 400 },
      );
    }

    try {
      const catalogue = await getCatalogue();

      if (view === "station" && stationId) {
        const station = findCatalogueStation(catalogue, stationId);

        if (!station) {
          return Response.json(
            { error: "Station unavailable" },
            { status: 404 },
          );
        }

        return Response.json(station);
      }

      const result =
        view === "geography"
          ? searchCatalogueGeography(catalogue, params)
          : searchCatalogue(catalogue, params);

      return Response.json(result);
    } catch (error) {
      console.warn("Catalogue unavailable:", error);
    }

    if (view !== "stations" || params.has("solar")) {
      return Response.json(
        {
          error:
            view === "geography"
              ? "Geographic discovery is temporarily unavailable"
              : "Solar discovery is temporarily unavailable",
        },
        {
          status: 503,
          headers: { "Retry-After": "15" },
        },
      );
    }

    try {
      const result = await searchStations(params);

      return Response.json({
        ...result,
        total: null,
        catalogueUpdatedAt: null,
        source: "live",
      });
    } catch {
      return Response.json(
        {
          error: "Radio discovery is temporarily unavailable",
        },
        {
          status: 503,
          headers: { "Retry-After": "15" },
        },
      );
    }
  };
};

export default createStationHandler();

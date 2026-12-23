import { buildSearchParams, searchStations } from "../lib/radioBrowser.ts";
import { searchCatalogue } from "../lib/catalogue.ts";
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

    try {
      const url = new URL(request.url);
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
      const result = searchCatalogue(catalogue, params);

      return Response.json(result);
    } catch (error) {
      console.warn("Catalogue unavailable:", error);
    }

    if (params.has("solar")) {
      return Response.json(
        {
          error: "Solar discovery is temporarily unavailable",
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
        { error: "Radio discovery is temporarily unavailable" },
        {
          status: 503,
          headers: { "Retry-After": "15" },
        },
      );
    }
  };
};

export default createStationHandler();

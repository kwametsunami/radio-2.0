import type { Station } from "../types/station";
import type { SolarMode } from "./solarDiscovery";

export type StationSearchQuery = {
  name?: string;
  tag?: string;
  countryCode?: string;
  language?: string;
  bitrateMin?: number;
  limit?: number;
  offset?: number;
  solar?: SolarMode;
  solarAt?: string;
};

export type StationSearchResult = {
  stations: Station[];
  total: number | null;
  limit: number;
  offset: number;
  hasMore: boolean;
  catalogueUpdatedAt: string | null;
  source: "catalogue" | "live";
};

type SearchOptions = {
  signal?: AbortSignal;
  fetcher?: typeof fetch;
};

export class StationApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "StationApiError";
    this.status = status;
  }
}

export function buildStationQuery(query: StationSearchQuery): URLSearchParams {
  const params = new URLSearchParams();

  if (query.name?.trim()) {
    params.set("name", query.name.trim());
  }

  if (query.tag?.trim()) {
    params.set("tag", query.tag.trim());
  }

  if (query.countryCode?.trim()) {
    params.set("countrycode", query.countryCode.trim().toUpperCase());
  }

  if (query.language?.trim()) {
    params.set("language", query.language.trim());
  }

  if (query.solar && query.solar !== "all") {
    params.set("solar", query.solar);

    if (query.solarAt) {
      params.set("solarAt", query.solarAt);
    }
  }

  params.set("bitrateMin", String(query.bitrateMin ?? 0));
  params.set("limit", String(query.limit ?? 50));
  params.set("offset", String(query.offset ?? 0));

  return params;
}

function isStationSearchResult(value: unknown): value is StationSearchResult {
  if (!value || typeof value !== "object") {
    return false;
  }

  const result = value as Record<string, unknown>;

  return (
    Array.isArray(result.stations) &&
    result.stations.every(
      (station) =>
        station &&
        typeof station.id === "string" &&
        typeof station.name === "string" &&
        typeof station.streamUrl === "string",
    ) &&
    (result.total === null ||
      (typeof result.total === "number" &&
        Number.isInteger(result.total) &&
        result.total >= 0)) &&
    typeof result.limit === "number" &&
    Number.isInteger(result.limit) &&
    result.limit > 0 &&
    typeof result.offset === "number" &&
    Number.isInteger(result.offset) &&
    result.offset >= 0 &&
    typeof result.hasMore === "boolean" &&
    (result.catalogueUpdatedAt === null ||
      typeof result.catalogueUpdatedAt === "string") &&
    (result.source === "catalogue" || result.source === "live")
  );
}

export async function searchStations(
  query: StationSearchQuery,
  options: SearchOptions = {},
): Promise<StationSearchResult> {
  const params = buildStationQuery(query);
  const fetcher = options.fetcher ?? fetch;

  const response = await fetcher(`/.netlify/functions/stations?${params}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal: options.signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);

    throw new StationApiError(
      typeof body?.error === "string"
        ? body.error
        : "Unable to retrieve radio stations",
      response.status,
    );
  }

  const result: unknown = await response.json();

  if (!isStationSearchResult(result)) {
    throw new Error("Invalid station API response");
  }

  return result;
}

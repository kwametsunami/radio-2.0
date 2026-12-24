import { buildStationQuery, StationApiError } from "./stationApi.ts";

import type { StationSearchQuery } from "./stationApi.ts";

import type { GeographyResult } from "../types/geography";

import type { Station } from "../types/station";

const ENDPOINT = "/.netlify/functions/stations";

export function buildGeographyQuery(query: StationSearchQuery): string {
  const params = buildStationQuery(query);

  params.delete("limit");
  params.delete("offset");
  params.set("view", "geography");

  return params.toString();
}

async function request(params: string, signal?: AbortSignal) {
  const response = await fetch(`${ENDPOINT}?${params}`, { signal });

  const data = await response.json();

  if (!response.ok) {
    throw new StationApiError(
      data?.error ?? "Unable to retrieve map data",
      response.status,
    );
  }

  return data;
}

export async function fetchGeography(
  query: string,
  signal?: AbortSignal,
): Promise<GeographyResult> {
  const data = await request(query, signal);

  if (
    !Array.isArray(data?.points) ||
    !Array.isArray(data?.countries) ||
    typeof data?.total !== "number" ||
    !data?.counts ||
    data.source !== "catalogue"
  ) {
    throw new Error("Invalid geographic response");
  }

  return data;
}

export async function fetchStationById(
  id: string,
  signal?: AbortSignal,
): Promise<Station> {
  const params = new URLSearchParams({
    view: "station",
    id,
  });

  const data = await request(params.toString(), signal);

  if (
    data?.id !== id ||
    typeof data?.name !== "string" ||
    typeof data?.streamUrl !== "string"
  ) {
    throw new Error("Invalid station response");
  }

  return data;
}

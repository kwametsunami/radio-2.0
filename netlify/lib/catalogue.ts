import type { Station } from "../../src/types/station";
import { normalizeStations } from "../../src/services/stationNormalizer.ts";
import { scoreStationTag, getPopularityBoost } from "./stationRelevance.ts";
import { enrichStationWithAlternates } from "./stationGroups.ts";
import { getSolarPosition } from "../../src/services/solarPosition.ts";

import {
  readSolarFilter,
  matchesSolarMode,
} from "../../src/services/solarDiscovery.ts";

export type Catalogue = {
  schemaVersion: 1;
  generatedAt: string;
  stations: Station[];
};

export const createCatalogue = (raw: unknown): Catalogue => {
  const normalized = normalizeStations(raw);

  const stations = [
    ...new Map(normalized.map((station) => [station.id, station])).values(),
  ];

  stations.sort(
    (a, b) =>
      (b.clickCount ?? 0) - (a.clickCount ?? 0) || a.id.localeCompare(b.id),
  );

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    stations,
  };
};

export const getCatalogueMatches = (
  catalogue: Catalogue,
  params: URLSearchParams,
) => {
  const name = params.get("name")?.toLowerCase();
  const tag = params.get("tag")?.toLowerCase();
  const language = params.get("language")?.toLowerCase();
  const countryCode = params.get("countrycode");

  const bitrateMin = Number(params.get("bitrateMin") ?? 0);

  const solar = readSolarFilter(params);

  const sun = solar.mode === "all" ? null : getSolarPosition(solar.at);

  const matches: {
    station: Station;
    relevance: number;
  }[] = [];

  for (const station of catalogue.stations) {
    if (station.lastCheckOk !== true) continue;

    if (name && !station.name.toLowerCase().includes(name)) {
      continue;
    }

    if (
      language &&
      !station.languages.some((value) => value.toLowerCase().includes(language))
    ) {
      continue;
    }

    if (countryCode && station.countryCode !== countryCode) {
      continue;
    }

    if ((station.bitrateKbps ?? 0) < bitrateMin) {
      continue;
    }

    if (sun && !matchesSolarMode(station.location, solar.mode, sun)) {
      continue;
    }

    const relevance = tag ? scoreStationTag(station, tag) : 0;

    if (relevance === null) continue;

    matches.push({
      station,
      relevance: relevance + getPopularityBoost(station.clickCount),
    });
  }

  return matches;
};

export const searchCatalogue = (
  catalogue: Catalogue,
  params: URLSearchParams,
) => {
  const limit = Number(params.get("limit") ?? 50);
  const offset = Number(params.get("offset") ?? 0);

  const matches = getCatalogueMatches(catalogue, params);

  matches.sort(
    (a, b) =>
      b.relevance - a.relevance ||
      (b.station.clickCount ?? 0) - (a.station.clickCount ?? 0) ||
      a.station.id.localeCompare(b.station.id),
  );

  return {
    stations: matches
      .slice(offset, offset + limit)
      .map(({ station }) =>
        enrichStationWithAlternates(station, catalogue.stations),
      ),
    total: matches.length,
    limit,
    offset,
    hasMore: offset + limit < matches.length && offset + limit <= 10000,
    catalogueUpdatedAt: catalogue.generatedAt,
    source: "catalogue",
  };
};

export function findCatalogueStation(
  catalogue: Catalogue,
  id: string,
): Station | null {
  const station = catalogue.stations.find(
    (entry) => entry.id === id && entry.lastCheckOk === true,
  );

  return station
    ? enrichStationWithAlternates(station, catalogue.stations)
    : null;
}

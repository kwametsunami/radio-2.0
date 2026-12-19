import type { Station } from "../../src/types/station";
import { normalizeStations } from "../../src/services/stationNormalizer.ts";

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

export const searchCatalogue = (
  catalogue: Catalogue,
  params: URLSearchParams,
) => {
  const name = params.get("name")?.toLowerCase();
  const tag = params.get("tag")?.toLowerCase();
  const language = params.get("language")?.toLowerCase();
  const countryCode = params.get("countrycode");

  const bitrateMin = Number(params.get("bitrateMin") ?? 0);
  const limit = Number(params.get("limit") ?? 50);
  const offset = Number(params.get("offset") ?? 0);

  const matches = catalogue.stations.filter((station) => {
    if (station.lastCheckOk !== true) return false;

    if (name && !station.name.toLowerCase().includes(name)) {
      return false;
    }

    if (
      tag &&
      !station.tags.some((value) => value.toLowerCase().includes(tag))
    ) {
      return false;
    }

    if (
      language &&
      !station.languages.some((value) => value.toLowerCase().includes(language))
    ) {
      return false;
    }

    if (countryCode && station.countryCode !== countryCode) {
      return false;
    }

    if ((station.bitrateKbps ?? 0) < bitrateMin) {
      return false;
    }

    return true;
  });

  return {
    stations: matches.slice(offset, offset + limit),
    total: matches.length,
    limit,
    offset,
    hasMore: offset + limit < matches.length && offset + limit <= 10000,
    catalogueUpdatedAt: catalogue.generatedAt,
    source: "catalogue",
  };
};

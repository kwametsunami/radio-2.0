import type { Catalogue } from "./catalogue.ts";
import { getCatalogueMatches } from "./catalogue.ts";

import type {
  GeographyResult,
  CountryStationCount,
} from "../../src/types/geography";

export function searchCatalogueGeography(
  catalogue: Catalogue,
  params: URLSearchParams,
): GeographyResult {
  const matches = getCatalogueMatches(catalogue, params);

  const points: GeographyResult["points"] = [];

  const countries = new Map<string, CountryStationCount>();

  let countryOnly = 0;
  let unlocated = 0;

  for (const { station } of matches) {
    const { id, location, countryCode } = station;

    if (location) {
      points.push({
        id,
        name: station.name,
        ...location,
      });
    } else if (countryCode) {
      countryOnly++;
    } else {
      unlocated++;
    }

    if (countryCode) {
      const entry = countries.get(countryCode) ?? {
        countryCode,
        total: 0,
        precise: 0,
        countryOnly: 0,
      };

      entry.total++;

      if (location) {
        entry.precise++;
      } else {
        entry.countryOnly++;
      }

      countries.set(countryCode, entry);
    }
  }

  return {
    total: matches.length,
    points,
    countries: [...countries.values()].sort(
      (a, b) => b.total - a.total || a.countryCode.localeCompare(b.countryCode),
    ),
    counts: {
      precise: points.length,
      countryOnly,
      unlocated,
    },
    catalogueUpdatedAt: catalogue.generatedAt,
    source: "catalogue",
  };
}

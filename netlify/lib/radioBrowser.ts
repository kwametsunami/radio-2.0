import { Resolver } from "node:dns/promises";
import { normalizeStations } from "../../src/services/stationNormalizer.ts";
import { readSolarFilter } from "../../src/services/solarDiscovery.ts";

const DEFAULT_MIRROR = "de1.api.radio-browser.info";

const readInteger = (
  value: string | null,
  fallback: number,
  min: number,
  max: number,
): number => {
  if (value === null) return fallback;

  if (!/^\d+$/.test(value)) {
    throw new Error("Invalid numeric parameter");
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error("Numeric parameter out of range");
  }

  return number;
};

export const buildSearchParams = (input: URLSearchParams): URLSearchParams => {
  const params = new URLSearchParams();

  for (const key of ["name", "tag", "language"]) {
    const value = input.get(key)?.trim();

    if (!value) continue;

    if (value.length > 100) {
      throw new Error("Search term is too long");
    }

    params.set(key, value);
  }

  const countryCode = input.get("countrycode")?.trim().toUpperCase();

  if (countryCode) {
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      throw new Error("Invalid country code");
    }

    params.set("countrycode", countryCode);
  }

  const solar = readSolarFilter(input);

  if (solar.mode !== "all") {
    params.set("solar", solar.mode);
    params.set("solarAt", solar.at.toISOString());
  }

  const bitrate = readInteger(input.get("bitrateMin"), 0, 0, 3200);
  const limit = readInteger(input.get("limit"), 50, 1, 100);
  const offset = readInteger(input.get("offset"), 0, 0, 10000);

  params.set("bitrateMin", String(bitrate));
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  params.set("hidebroken", "true");
  params.set("order", "clickcount");
  params.set("reverse", "true");

  return params;
};

export const discoverMirrors = async (): Promise<string[]> => {
  const resolver = new Resolver({
    timeout: 2000,
    tries: 1,
  });

  try {
    const records = await resolver.resolveSrv("_api._tcp.radio-browser.info");

    const mirrors = [
      ...new Set(
        records
          .filter((record) => record.port === 443)
          .map((record) => record.name.replace(/\.$/, ""))
          .filter((name) =>
            /^[a-z0-9.-]+\.api\.radio-browser\.info$/i.test(name),
          ),
      ),
    ];

    if (mirrors.length === 0) return [DEFAULT_MIRROR];

    const start = Math.floor(Math.random() * mirrors.length);

    return [...mirrors.slice(start), ...mirrors.slice(0, start)];
  } catch {
    return [DEFAULT_MIRROR];
  }
};

type SearchOptions = {
  mirrors?: string[];
  fetcher?: typeof fetch;
};

export const searchStations = async (
  params: URLSearchParams,
  options: SearchOptions = {},
) => {
  const mirrors = options.mirrors ?? (await discoverMirrors());
  const fetcher = options.fetcher ?? fetch;

  const attempts =
    mirrors.length === 1 ? [mirrors[0], mirrors[0]] : mirrors.slice(0, 3);

  for (const mirror of attempts) {
    try {
      const response = await fetcher(
        `https://${mirror}/json/stations/search?${params}`,
        {
          signal: AbortSignal.timeout(4000),
          redirect: "error",
          headers: {
            "User-Agent": "TR-1-FM/2.0",
            Accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload: unknown = await response.json();
      const normalized = normalizeStations(payload);

      if (
        Array.isArray(payload) &&
        payload.length > 0 &&
        normalized.length === 0
      ) {
        throw new Error("Invalid station response");
      }

      const stations = [
        ...new Map(normalized.map((station) => [station.id, station])).values(),
      ];

      const limit = Number(params.get("limit"));
      const offset = Number(params.get("offset"));

      return {
        stations,
        limit,
        offset,
        hasMore:
          Array.isArray(payload) &&
          payload.length === limit &&
          offset + limit <= 10000,
      };
    } catch (error) {
      console.warn(`Radio Browser request failed: ${mirror}`, error);
    }
  }

  throw new Error("Radio Browser is temporarily unavailable");
};

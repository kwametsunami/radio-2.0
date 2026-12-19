import type { Station, StationLocation } from "../types/station";

const readString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

const readNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const readBoolean = (value: unknown): boolean | null => {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;

  return null;
};

const readList = (value: unknown): string[] => {
  const text = readString(value);

  if (!text) return [];

  return [
    ...new Set(
      text
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
};

const readUrl = (value: unknown): string | null => {
  const text = readString(value);

  if (!text) return null;

  try {
    const url = new URL(text);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }

    return text;
  } catch {
    return null;
  }
};

const readLocation = (
  latitude: unknown,
  longitude: unknown,
): StationLocation | null => {
  const lat = readNumber(latitude);
  const lng = readNumber(longitude);

  if (
    lat === null ||
    lng === null ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return {
    latitude: lat,
    longitude: lng,
  };
};

export const normalizeStation = (value: unknown): Station | null => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const raw = value as Record<string, unknown>;

  const id = readString(raw.stationuuid);
  const name = readString(raw.name);
  const originalStreamUrl = readUrl(raw.url);
  const streamUrl = readUrl(raw.url_resolved) ?? originalStreamUrl;
  const bitrate = readNumber(raw.bitrate);

  if (!id || !name || !streamUrl) return null;

  return {
    id,
    legacyChangeId: readString(raw.changeuuid),
    name,
    streamUrl,
    originalStreamUrl,
    homepage: readUrl(raw.homepage),
    logoUrl: readUrl(raw.favicon),
    tags: readList(raw.tags),
    country: readString(raw.country),
    countryCode: readString(raw.countrycode)?.toUpperCase() ?? null,
    region: readString(raw.state),
    languages: readList(raw.language),
    languageCodes: readList(raw.languagecodes),
    location: readLocation(raw.geo_lat, raw.geo_long),
    codec: readString(raw.codec),
    bitrateKbps: bitrate !== null && bitrate > 0 ? bitrate : null,
    isHls: readBoolean(raw.hls),
    lastCheckOk: readBoolean(raw.lastcheckok),
    lastCheckedAt: readString(raw.lastchecktime_iso8601),
    votes: readNumber(raw.votes),
    clickCount: readNumber(raw.clickcount),
    clickTrend: readNumber(raw.clicktrend),
  };
};

export const normalizeStations = (value: unknown): Station[] => {
  if (!Array.isArray(value)) {
    throw new TypeError("Expected an array of radio stations");
  }

  return value
    .map(normalizeStation)
    .filter((station): station is Station => station !== null);
};

import type { Station } from "../types/station";

export type ArtworkStation = Pick<
  Station,
  "id" | "name" | "countryCode" | "logoUrl"
>;

const palettes = [
  { background: "#d2b26e", foreground: "#30291f" },
  { background: "#536151", foreground: "#f0ebdc" },
  { background: "#ac4e38", foreground: "#fff4e4" },
  { background: "#303735", foreground: "#eae6d9" },
  { background: "#64798a", foreground: "#ffffff" },
  { background: "#ded9ca", foreground: "#33372f" },
] as const;

function hashString(value: string): number {
  let hash = 2166136261;

  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

const getInitials = (name: string): string => {
  const words = name.trim().match(/[\p{L}\p{N}]+/gu) ?? [];

  if (words.length >= 2) {
    return words
      .slice(0, 2)
      .map((word) => Array.from(word)[0] ?? "")
      .join("")
      .toUpperCase();
  }

  return Array.from(words[0] ?? "FM")
    .slice(0, 2)
    .join("")
    .toUpperCase();
};

export function getStationIdentity(station: ArtworkStation) {
  const hash = hashString(station.id);
  const palette = palettes[hash % palettes.length];

  const country = station.countryCode?.toUpperCase() ?? "";

  return {
    initials: getInitials(station.name),
    countryCode: /^[A-Z]{2}$/.test(country) ? country : null,
    background: palette.background,
    foreground: palette.foreground,
    variant: hash % 3,
  };
}

function isSecureImageUrl(value: string | null): value is string {
  if (!value) return false;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function getArtworkSources(
  station: ArtworkStation,
  curatedLogoUrl: string | null = null,
): string[] {
  return [
    ...new Set([curatedLogoUrl, station.logoUrl].filter(isSecureImageUrl)),
  ];
}

import type { Station } from "../../src/types/station";

const normalize = (value: string): string =>
  value.normalize("NFKC").toLowerCase().trim();

const toWords = (value: string): string =>
  normalize(value)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const containsPhrase = (value: string, query: string): boolean => {
  const text = toWords(value);
  const phrase = toWords(query);

  return phrase !== "" && ` ${text} `.includes(` ${phrase} `);
};

const seasonalTerms = [
  "christmas",
  "xmas",
  "navidad",
  "noël",
  "weihnachten",
  "christmas carols",
];

export function scoreStationTag(
  station: Station,
  query: string,
): number | null {
  const term = normalize(query);

  if (!term) return 0;

  const tags = station.tags.map(normalize);
  const nameMatches = containsPhrase(station.name, term);

  const exactMatch = tags.some((tag) => tag === term);

  const phraseMatch = tags.some((tag) => containsPhrase(tag, term));

  const partialMatch = tags.some((tag) => tag.includes(term));

  if (!exactMatch && !phraseMatch && !partialMatch && !nameMatches) {
    return null;
  }

  let score = exactMatch ? 100 : phraseMatch ? 70 : partialMatch ? 35 : 0;

  if (nameMatches) {
    score += station.name.length <= 60 ? 45 : 15;
  }

  score += Math.max(0, 30 - Math.max(0, tags.length - 2) * 3);

  const searchingSeasonal = seasonalTerms.some((word) =>
    containsPhrase(term, word),
  );

  const seasonalStation = seasonalTerms.some((word) =>
    containsPhrase(station.name, word),
  );

  if (!searchingSeasonal && seasonalStation) {
    score -= 65;
  }

  return Math.max(1, score);
}

export function getPopularityBoost(clickCount: number | null): number {
  const clicks = Math.max(0, clickCount ?? 0);

  return Math.min(45, 12 * Math.log10(1 + clicks));
}

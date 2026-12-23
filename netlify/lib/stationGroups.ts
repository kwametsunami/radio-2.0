import type { Station, AlternateStream } from "../../src/types/station";

const stationGroups: Record<string, readonly string[]> = {
  "ambient-sleeping-pill": [
    "961fa288-0601-11e8-ae97-52543be04c81",
    "5886456b-6ed3-40c8-a2c4-4167793d225b",
    "4b4d1308-9fdb-42a7-b92d-6370bc3284fe",
  ],
  "somafm-seven-inch-soul": [
    "9612102b-0601-11e8-ae97-52543be04c81",
    "0c823fbb-8807-40ac-ab9c-3581d0a39cd8",
  ],
};

const groupIndex = new Map<string, string>();

for (const [groupId, stationIds] of Object.entries(stationGroups)) {
  for (const stationId of stationIds) {
    groupIndex.set(stationId, groupId);
  }
}

export function getStationGroupId(stationId: string): string | null {
  return groupIndex.get(stationId) ?? null;
}

export function enrichStationWithAlternates(
  station: Station,
  catalogue: readonly Station[],
): Station {
  const groupId = getStationGroupId(station.id);

  if (!groupId) {
    return station;
  }

  const memberIds = new Set(stationGroups[groupId]);

  const alternateStreams: AlternateStream[] = catalogue
    .filter(
      (candidate) =>
        candidate.id !== station.id &&
        memberIds.has(candidate.id) &&
        candidate.lastCheckOk === true,
    )
    .map((candidate) => ({
      stationId: candidate.id,
      streamUrl: candidate.streamUrl,
      originalStreamUrl: candidate.originalStreamUrl,
      codec: candidate.codec,
      bitrateKbps: candidate.bitrateKbps,
      isHls: candidate.isHls,
    }))
    .sort(
      (a, b) =>
        Number(b.streamUrl.startsWith("https:")) -
          Number(a.streamUrl.startsWith("https:")) ||
        (b.bitrateKbps ?? 0) - (a.bitrateKbps ?? 0),
    );

  return {
    ...station,
    groupId,
    alternateStreams,
  };
}

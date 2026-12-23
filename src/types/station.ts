export type StationLocation = {
  latitude: number;
  longitude: number;
};

export type AlternateStream = {
  stationId: string;
  streamUrl: string;
  originalStreamUrl: string | null;
  codec: string | null;
  bitrateKbps: number | null;
  isHls: boolean | null;
};

export type Station = {
  id: string;
  legacyChangeId: string | null;
  name: string;
  streamUrl: string;
  originalStreamUrl: string | null;
  homepage: string | null;
  logoUrl: string | null;
  tags: string[];
  country: string | null;
  countryCode: string | null;
  region: string | null;
  languages: string[];
  languageCodes: string[];
  location: StationLocation | null;
  codec: string | null;
  bitrateKbps: number | null;
  isHls: boolean | null;
  lastCheckOk: boolean | null;
  lastCheckedAt: string | null;
  votes: number | null;
  clickCount: number | null;
  clickTrend: number | null;
  groupId?: string;
  alternateStreams?: AlternateStream[];
};

export type MapStationPoint = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
};

export type CountryStationCount = {
  countryCode: string;
  total: number;
  precise: number;
  countryOnly: number;
};

export type GeographyResult = {
  total: number;
  points: MapStationPoint[];
  countries: CountryStationCount[];
  counts: {
    precise: number;
    countryOnly: number;
    unlocated: number;
  };
  catalogueUpdatedAt: string;
  source: "catalogue";
};

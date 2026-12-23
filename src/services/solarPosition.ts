const RAD = Math.PI / 180;

export type SolarPosition = {
  latitude: number;
  longitude: number;
};

export function getSolarPosition(date = new Date()): SolarPosition {
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);

  const days = (Date.UTC(year + 1, 0, 1) - start) / 86400000;

  const gamma =
    ((2 * Math.PI) / days) * ((date.getTime() - start) / 86400000 - 0.5);

  const equationOfTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const utcMinutes =
    date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;

  const longitude = (720 - utcMinutes - equationOfTime) / 4;

  return {
    latitude: declination / RAD,
    longitude: ((((longitude + 180) % 360) + 360) % 360) - 180,
  };
}

export function getSolarAltitude(
  latitude: number,
  longitude: number,
  sun: SolarPosition,
): number {
  const lat = latitude * RAD;
  const decl = sun.latitude * RAD;
  const hourAngle = (longitude - sun.longitude) * RAD;

  const dot =
    Math.sin(lat) * Math.sin(decl) +
    Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);

  return Math.asin(Math.max(-1, Math.min(1, dot))) / RAD;
}

export function getNightOpacity(altitude: number): number {
  const t = Math.max(0, Math.min(1, (2 - altitude) / 14));

  return 0.48 * t * t * (3 - 2 * t);
}

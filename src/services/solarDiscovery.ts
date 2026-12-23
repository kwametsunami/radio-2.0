import type { StationLocation } from "../types/station";
import { getSolarAltitude, type SolarPosition } from "./solarPosition.ts";

export type SolarMode = "all" | "sunrise" | "daylight" | "sunset" | "night";

export type SolarFilter =
  | { mode: "all" }
  | { mode: Exclude<SolarMode, "all">; at: Date };

export function readSolarFilter(params: URLSearchParams): SolarFilter {
  const mode = params.get("solar") ?? "all";

  if (mode === "all") return { mode };

  if (
    mode !== "sunrise" &&
    mode !== "daylight" &&
    mode !== "sunset" &&
    mode !== "night"
  ) {
    throw new Error("Invalid solar mode");
  }

  const value = params.get("solarAt") ?? "";
  const at = new Date(value);

  if (!Number.isFinite(at.getTime()) || at.toISOString() !== value) {
    throw new Error("Invalid solar search time");
  }

  return { mode, at };
}

export function matchesSolarMode(
  location: StationLocation | null,
  mode: SolarMode,
  sun: SolarPosition,
): boolean {
  if (mode === "all") return true;
  if (!location) return false;

  const altitude = getSolarAltitude(location.latitude, location.longitude, sun);

  if (mode === "daylight") return altitude >= 0;
  if (mode === "night") return altitude <= -6;

  const rad = Math.PI / 180;

  const crossing =
    -Math.tan(location.latitude * rad) * Math.tan(sun.latitude * rad);

  if (
    Math.abs(location.latitude) >= 90 ||
    Math.abs(crossing) >= 1 ||
    Math.abs(altitude) > 6
  ) {
    return false;
  }

  const hourAngle =
    ((((location.longitude - sun.longitude + 180) % 360) + 360) % 360) - 180;

  return mode === "sunrise"
    ? hourAngle > -180 && hourAngle < 0
    : hourAngle > 0 && hourAngle < 180;
}

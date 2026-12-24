import type { MapStationPoint } from "../types/geography";

export type StationCluster = {
  id: string;
  latitude: number;
  longitude: number;
  points: MapStationPoint[];
};

export function getClusterZoom(zoom: number): number {
  return Math.floor(zoom);
}

export function clusterMapPoints(
  points: MapStationPoint[],
  project: (point: MapStationPoint) => {
    x: number;
    y: number;
  },
  cellSize = 48,
): StationCluster[] {
  const groups = new Map<string, StationCluster>();

  for (const point of points) {
    const pixel = project(point);

    const id =
      `${Math.floor(pixel.x / cellSize)}:` +
      `${Math.floor(pixel.y / cellSize)}`;

    const cluster = groups.get(id) ?? {
      id,
      latitude: 0,
      longitude: 0,
      points: [],
    };

    cluster.latitude += point.latitude;
    cluster.longitude += point.longitude;
    cluster.points.push(point);

    groups.set(id, cluster);
  }

  return [...groups.values()].map((cluster) => ({
    ...cluster,
    latitude: cluster.latitude / cluster.points.length,
    longitude: cluster.longitude / cluster.points.length,
  }));
}

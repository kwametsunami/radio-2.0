import test, { describe } from "node:test";
import assert from "node:assert/strict";

import {
  clusterMapPoints,
  getClusterZoom,
} from "../src/services/mapClusters.ts";

describe("Basic map clustering", () => {
  const points = [
    {
      id: "a",
      name: "A",
      latitude: 5,
      longitude: 10,
    },
    {
      id: "b",
      name: "B",
      latitude: 5,
      longitude: 12,
    },
    {
      id: "c",
      name: "C",
      latitude: 5,
      longitude: 110,
    },
  ];

  const project = (point) => ({
    x: point.longitude,
    y: point.latitude,
  });

  test("groups nearby stations", () => {
    const clusters = clusterMapPoints(points, project);

    assert.equal(clusters.length, 2);
    assert.equal(clusters[0].points.length, 2);
    assert.equal(clusters[0].longitude, 11);
  });

  test("breaks clusters apart when zooming in", () => {
    const clusters = clusterMapPoints(points, (point) => ({
      x: point.longitude * 32,
      y: point.latitude * 32,
    }));

    assert.equal(clusters.length, 3);
  });

  test("preserves every station", () => {
    const clusters = clusterMapPoints(points, project);

    assert.equal(
      clusters.flatMap((cluster) => cluster.points).length,
      points.length,
    );
  });

  test("handles empty results", () => {
    assert.deepEqual(clusterMapPoints([], project), []);
  });
});

describe("Hierarchical map clustering", () => {
  const points = Array.from({ length: 100 }, (_, index) => ({
    id: `station-${index}`,
    name: `Station ${index}`,
    latitude: (index % 10) * 0.5,
    longitude: Math.floor(index / 10) * 0.5,
  }));

  const clustersAt = (zoom) =>
    clusterMapPoints(points, (point) => ({
      x: point.longitude * 2 ** getClusterZoom(zoom),
      y: point.latitude * 2 ** getClusterZoom(zoom),
    }));

  test("fractional zoom levels retain the same clusters", () => {
    assert.deepEqual(clustersAt(4), clustersAt(4.5));
    assert.deepEqual(clustersAt(4.5), clustersAt(4.75));
  });

  test("clustering preserves all stations", () => {
    for (let zoom = 0; zoom <= 6; zoom++) {
      const clusters = clustersAt(zoom);
      const ids = clusters.flatMap((cluster) =>
        cluster.points.map((point) => point.id),
      );

      assert.equal(ids.length, points.length);
      assert.equal(new Set(ids).size, points.length);
    }
  });

  test("zooming in only subdivides existing clusters", () => {
    for (let zoom = 0; zoom < 6; zoom++) {
      const parents = clustersAt(zoom);
      const children = clustersAt(zoom + 1);

      const parentByStation = new Map();

      for (const parent of parents) {
        for (const point of parent.points) {
          parentByStation.set(point.id, parent.id);
        }
      }

      for (const child of children) {
        const parentIds = new Set(
          child.points.map((point) => parentByStation.get(point.id)),
        );

        assert.equal(parentIds.size, 1);
      }
    }
  });

  test("identical coordinates remain grouped", () => {
    const identical = points.slice(0, 3).map((point) => ({
      ...point,
      latitude: 43.65,
      longitude: -79.38,
    }));

    const clusters = clusterMapPoints(identical, (point) => ({
      x: point.longitude * 64,
      y: point.latitude * 64,
    }));

    assert.equal(clusters.length, 1);
    assert.equal(clusters[0].points.length, 3);
  });
});

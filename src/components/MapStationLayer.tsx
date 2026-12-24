import { useMemo, useState } from "react";
import { CircleMarker, Popup, Tooltip, useMapEvents } from "react-leaflet";
import { clusterMapPoints, getClusterZoom } from "../services/mapClusters";

import type { MapStationPoint } from "../types/geography";
import type { Station } from "../types/station";

type MapStationLayerProps = {
  points: MapStationPoint[];
  selected: Station | null;
  onTune: (id: string) => void;
  clustered?: boolean;
};

export default function MapStationLayer({
  points,
  selected,
  onTune,
  clustered = true,
}: MapStationLayerProps) {
  const [revision, setRevision] = useState(0);

  const update = () => {
    setRevision((value) => value + 1);
  };

  const map = useMapEvents({
    moveend: update,
    resize: update,
  });

  const clusterZoom = getClusterZoom(map.getZoom());

  const allClusters = useMemo(() => {
    if (!clustered) {
      return points.map((point) => ({
        id: point.id,
        latitude: point.latitude,
        longitude: point.longitude,
        points: [point],
      }));
    }

    return clusterMapPoints(
      points,
      (point) => map.project([point.latitude, point.longitude], clusterZoom),
      48,
    );
  }, [points, map, clusterZoom, clustered]);

  const clusters = useMemo(() => {
    const bounds = map.getBounds().pad(0.15);

    return allClusters.filter((cluster) =>
      bounds.contains([cluster.latitude, cluster.longitude]),
    );
  }, [allClusters, map, revision]);

  const selectedInResults = points.some((point) => point.id === selected?.id);

  return (
    <>
      {clusters.map((cluster) => {
        const count = cluster.points.length;
        const individual = count === 1;
        const point = cluster.points[0];

        const active = cluster.points.some(
          (entry) => entry.id === selected?.id,
        );

        const center: [number, number] = [cluster.latitude, cluster.longitude];

        const maxZoom = map.getZoom() >= map.getMaxZoom();

        const radius = individual
          ? active
            ? 6
            : 3.8
          : count >= 100
            ? 15
            : count >= 10
              ? 12
              : 10;

        return (
          <CircleMarker
            key={
              individual
                ? `station-${point.id}`
                : `cluster-${clusterZoom}-${cluster.id}`
            }
            center={center}
            radius={radius}
            pathOptions={{
              color: active ? "#ee936b" : "#f0efe8",
              fillColor: active ? "#ad4b2d" : "#303e34",
              fillOpacity: 1,
              opacity: 1,
              weight: active ? 2 : individual ? 1.2 : 1,
            }}
            eventHandlers={{
              click: () => {
                if (individual) {
                  onTune(point.id);
                } else if (!maxZoom) {
                  map.setView(
                    center,
                    Math.min(map.getMaxZoom(), clusterZoom + 1),
                  );
                }
              },
            }}
          >
            {individual ? (
              <Tooltip key="station-tooltip" pane="tooltipPane" direction="top">
                {point.name}
              </Tooltip>
            ) : (
              <Tooltip
                key="cluster-tooltip"
                pane="tooltipPane"
                permanent
                opacity={1}
                direction="center"
                className="tr1fm-cluster-count"
              >
                {count}
              </Tooltip>
            )}

            {!individual && maxZoom && (
              <Popup
                pane="popupPane"
                className="tr1fm-cluster-popup"
                minWidth={240}
                maxWidth={320}
              >
                <div className="tr1fm-cluster-header">
                  <span>Station cluster</span>
                  <strong>{count} stations</strong>
                </div>

                <div className="tr1fm-cluster-stations">
                  {cluster.points.map((station) => {
                    const isSelected = station.id === selected?.id;

                    return (
                      <button
                        key={station.id}
                        type="button"
                        data-selected={isSelected}
                        aria-label={`Tune into ${station.name}`}
                        onClick={() => onTune(station.id)}
                      >
                        <span className="tr1fm-cluster-dot" />

                        <span className="tr1fm-cluster-name">
                          {station.name}
                        </span>

                        <span className="tr1fm-cluster-action">
                          {isSelected ? "Selected" : "▶"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Popup>
            )}
          </CircleMarker>
        );
      })}

      {selected?.location && !selectedInResults && (
        <CircleMarker
          center={[selected.location.latitude, selected.location.longitude]}
          radius={6}
          pathOptions={{
            color: "#ee936b",
            fillColor: "#ad4b2d",
            fillOpacity: 1,
            weight: 2,
          }}
        >
          <Tooltip pane="tooltipPane" direction="top">
            {selected.name} · Outside search
          </Tooltip>
        </CircleMarker>
      )}
    </>
  );
}

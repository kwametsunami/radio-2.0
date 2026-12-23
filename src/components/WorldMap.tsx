import { useEffect, useState } from "react";
import { CRS } from "leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import type { FeatureCollection } from "geojson";
import DaylightOverlay from "./DaylightOverlay";

import {
  MapContainer,
  GeoJSON,
  CircleMarker,
  Pane,
  Polyline,
  Tooltip,
  useMap,
} from "react-leaflet";

import type { Station } from "../types/station";

import "leaflet/dist/leaflet.css";

type WorldMapProps = {
  stations: Station[];
  selected: Station | null;
  onTune: (station: Station) => void;
};

const worldBounds: LatLngBoundsExpression = [
  [-90, -180],
  [90, 180],
];

function MapControls() {
  const map = useMap();

  useEffect(() => {
    const updateZoomLimit = () => {
      map.invalidateSize({
        pan: false,
        animate: false,
      });

      const size = map.getSize();

      if (!size.x || !size.y) return;

      const northWest = map.project([90, -180], 0);
      const southEast = map.project([-90, 180], 0);

      const worldSize = southEast.subtract(northWest);

      const scale = Math.max(size.x / worldSize.x, size.y / worldSize.y);

      const zoom = map.getScaleZoom(scale, 0);
      const minZoom = Math.ceil(zoom / 0.25) * 0.25;

      map.setMinZoom(minZoom);

      map.panInsideBounds(worldBounds, {
        animate: false,
      });
    };

    updateZoomLimit();

    map.setView([0, 0], map.getMinZoom(), {
      animate: false,
    });

    const observer = new ResizeObserver(updateZoomLimit);

    observer.observe(map.getContainer());

    return () => observer.disconnect();
  }, [map]);

  return (
    <button
      className="tr1fm-map-reset"
      type="button"
      onClick={() => map.setView([0, 0], map.getMinZoom())}
    >
      World view
    </button>
  );
}

function Graticule() {
  return (
    <>
      {Array.from({ length: 11 }, (_, index) => {
        const longitude = -150 + index * 30;

        return (
          <Polyline
            key={`longitude-${longitude}`}
            positions={[
              [-90, longitude],
              [90, longitude],
            ]}
            interactive={false}
            pathOptions={{
              color: "#737f72",
              weight: 0.5,
              opacity: 0.25,
            }}
          />
        );
      })}

      {Array.from({ length: 5 }, (_, index) => {
        const latitude = -60 + index * 30;

        return (
          <Polyline
            key={`latitude-${latitude}`}
            positions={[
              [latitude, -180],
              [latitude, 180],
            ]}
            interactive={false}
            pathOptions={{
              color: "#737f72",
              weight: 0.5,
              opacity: 0.25,
            }}
          />
        );
      })}
    </>
  );
}

export default function WorldMap({
  stations,
  selected,
  onTune,
}: WorldMapProps) {
  const [geography, setGeography] = useState<FeatureCollection | null>(null);
  const [mapError, setMapError] = useState(false);
  const [daylightEnabled, setDaylightEnabled] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/maps/world.geojson", {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load geography");
        }

        return response.json();
      })
      .then((data) => {
        if (
          data.type !== "FeatureCollection" ||
          !Array.isArray(data.features)
        ) {
          throw new Error("Invalid geography data");
        }

        if (!controller.signal.aborted) {
          setGeography(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setMapError(true);
        }
      });

    return () => controller.abort();
  }, []);

  const located = stations.filter((station) => station.location !== null);

  const countryOnly = stations.filter(
    (station) => station.location === null && station.countryCode,
  );

  const unlocated = stations.length - located.length - countryOnly.length;

  const countryCodes = new Set(
    countryOnly.map((station) => station.countryCode),
  );

  const visibleStations =
    selected?.location && !located.some((station) => station.id === selected.id)
      ? [...located, selected]
      : located;

  return (
    <section className="tr1fm-map-panel" aria-label="World radio map">
      <div className="tr1fm-map-canvas">
        <MapContainer
          className="tr1fm-map"
          crs={CRS.EPSG4326}
          bounds={worldBounds}
          minZoom={-2}
          maxZoom={6}
          zoomSnap={0.25}
          zoomDelta={0.5}
          scrollWheelZoom={true}
          attributionControl={false}
          maxBounds={worldBounds}
          maxBoundsViscosity={1}
        >
          {geography && (
            <GeoJSON
              data={geography}
              interactive={false}
              style={(feature) => {
                const code =
                  feature?.properties?.ISO_A2_EH ?? feature?.properties?.ISO_A2;

                const highlighted = countryCodes.has(code);

                return {
                  color: "#879083",
                  weight: 0.75,
                  fillColor: highlighted ? "#9da88d" : "#c8cebd",
                  fillOpacity: 1,
                };
              }}
            />
          )}
          <DaylightOverlay enabled={daylightEnabled} />

          <Graticule />

          <Pane name="radio-stations" style={{ zIndex: 420 }}>
            {visibleStations.map((station) => {
              if (!station.location) return null;

              const active = selected?.id === station.id;

              return (
                <CircleMarker
                  key={station.id}
                  center={[
                    station.location.latitude,
                    station.location.longitude,
                  ]}
                  radius={active ? 7 : 4}
                  pathOptions={{
                    color: active ? "#c44e2c" : "#39483b",
                    fillColor: active ? "#c44e2c" : "#39483b",
                    fillOpacity: 1,
                    weight: 1.5,
                  }}
                  eventHandlers={{
                    click: () => onTune(station),
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]}>
                    {station.name}
                  </Tooltip>
                </CircleMarker>
              );
            })}
          </Pane>

          <MapControls />
        </MapContainer>

        {mapError && (
          <p className="tr1fm-map-error" role="alert">
            Unable to load world map.
          </p>
        )}
      </div>

      <div className="tr1fm-map-legend">
        <button
          type="button"
          className="tr1fm-daylight-toggle"
          aria-pressed={daylightEnabled}
          onClick={() => setDaylightEnabled((previous) => !previous)}
        >
          <span className="tr1fm-daylight-indicator" />
          Daylight
        </button>
        <div>
          <span className="tr1fm-legend-dot" />
          {located.length} precise locations
        </div>

        <div>
          <span className="tr1fm-legend-country" />
          {countryOnly.length} country-only
        </div>

        <div>{unlocated} unlocated</div>

        <span className="tr1fm-map-credit">Natural Earth</span>
      </div>
    </section>
  );
}

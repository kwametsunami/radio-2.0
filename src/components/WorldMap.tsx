import { useEffect, useState } from "react";
import { CRS } from "leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import type { FeatureCollection } from "geojson";
import DaylightOverlay from "./DaylightOverlay";
import MapStationLayer from "./MapStationLayer";
import MapCountryLayer from "./MapCountryLayer";

import { COUNTRY_DENSITY } from "../services/countryDiscovery";

import type { GeographyResult } from "../types/geography";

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
  discovery: GeographyResult | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selected: Station | null;
  onTune: (id: string) => void;
  selectedCountry: string | null;
  onCountrySelect: (countryCode: string | null) => void;
};

const worldBounds: LatLngBoundsExpression = [
  [-90, -180],
  [90, 180],
];

function MapControls({ onReset }: { onReset: () => void }) {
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
      onClick={() => {
        onReset();
        map.setView([0, 0], map.getMinZoom());
      }}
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
  discovery,
  loading,
  error,
  onRetry,
  selected,
  onTune,
  selectedCountry,
  onCountrySelect,
}: WorldMapProps) {
  const [geography, setGeography] = useState<FeatureCollection | null>(null);
  const [mapError, setMapError] = useState(false);
  const [daylightEnabled, setDaylightEnabled] = useState(true);
  const [clustersEnabled, setClustersEnabled] = useState(true);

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

  const counts = discovery?.counts;

  const countryCodes = new Set(
    discovery?.countries
      .filter((country) => country.countryOnly > 0)
      .map((country) => country.countryCode) ?? [],
  );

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
            <MapCountryLayer
              geography={geography}
              countries={discovery?.countries}
              selectedCountry={selectedCountry}
              onSelect={onCountrySelect}
            />
          )}
          <DaylightOverlay enabled={daylightEnabled} />

          <Graticule />

          <Pane name="radio-stations" style={{ zIndex: 420 }}>
            <MapStationLayer
              points={discovery?.points ?? []}
              selected={selected}
              onTune={onTune}
              clustered={clustersEnabled}
            />
          </Pane>

          <MapControls
            onReset={() => {
              if (selectedCountry !== null) {
                onCountrySelect(null);
              }
            }}
          />
        </MapContainer>

        {mapError && (
          <p className="tr1fm-map-error" role="alert">
            Unable to load world map.
          </p>
        )}
      </div>

      <div className="tr1fm-map-legend">
        {loading && <span role="status">Loading locations...</span>}
        {error && (
          <div role="alert">
            <span>{error}</span>
            <button type="button" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}
        <div
          className="tr1fm-map-display"
          role="group"
          aria-label="Map display mode"
        >
          <button
            type="button"
            aria-pressed={clustersEnabled}
            onClick={() => setClustersEnabled(true)}
          >
            Clusters
          </button>

          <button
            type="button"
            aria-pressed={!clustersEnabled}
            onClick={() => setClustersEnabled(false)}
          >
            Points
          </button>
        </div>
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
          {counts?.precise ?? 0} precise locations
        </div>
        <div>
          <span className="tr1fm-legend-country" />
          {counts?.countryOnly ?? 0} country-only
        </div>
        {counts?.unlocated ?? 0} unlocated
        <span className="tr1fm-map-credit">Natural Earth</span>
        <div className="tr1fm-density-legend">
          <span>Stations per country</span>

          <div className="tr1fm-density-scale">
            {COUNTRY_DENSITY.map((level) => (
              <div key={level.min} className="tr1fm-density-level">
                <span
                  className="tr1fm-density-swatch"
                  style={{ backgroundColor: level.color }}
                />
                <span>{level.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

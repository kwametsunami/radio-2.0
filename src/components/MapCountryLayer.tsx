import { useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { GeoJSON, useMap } from "react-leaflet";

import type { FeatureCollection } from "geojson";
import type { CountryStationCount } from "../types/geography";

import {
  getCountryCode,
  getCountryFill,
  getCountryName,
} from "../services/countryDiscovery";

type MapCountryLayerProps = {
  geography: FeatureCollection;
  countries: CountryStationCount[] | undefined;
  selectedCountry: string | null;
  onSelect: (countryCode: string) => void;
};

export default function MapCountryLayer({
  geography,
  countries,
  selectedCountry,
  onSelect,
}: MapCountryLayerProps) {
  const map = useMap();

  const gesture = useRef<{
    start: { x: number; y: number } | null;
    moved: boolean;
  }>({
    start: null,
    moved: false,
  });

  useEffect(() => {
    const container = map.getContainer();

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;

      gesture.current = {
        start: {
          x: event.clientX,
          y: event.clientY,
        },
        moved: false,
      };
    };

    const handlePointerMove = (event: PointerEvent) => {
      const start = gesture.current.start;

      if (!start) return;

      const distance = Math.hypot(
        event.clientX - start.x,
        event.clientY - start.y,
      );

      if (distance > 6) {
        gesture.current.moved = true;
      }
    };

    const handlePointerUp = () => {
      gesture.current.start = null;
    };

    const handlePointerCancel = () => {
      gesture.current.start = null;
      gesture.current.moved = true;
    };

    const handleDragStart = () => {
      gesture.current.moved = true;
    };

    container.addEventListener("pointerdown", handlePointerDown, true);

    window.addEventListener("pointermove", handlePointerMove, true);

    window.addEventListener("pointerup", handlePointerUp, true);

    window.addEventListener("pointercancel", handlePointerCancel, true);

    map.on("dragstart", handleDragStart);

    return () => {
      container.removeEventListener("pointerdown", handlePointerDown, true);

      window.removeEventListener("pointermove", handlePointerMove, true);

      window.removeEventListener("pointerup", handlePointerUp, true);

      window.removeEventListener("pointercancel", handlePointerCancel, true);

      map.off("dragstart", handleDragStart);
    };
  }, [map]);

  const counts = useMemo(
    () =>
      new Map(
        (countries ?? []).map((country) => [
          country.countryCode,
          country.total,
        ]),
      ),
    [countries],
  );

  const latest = useRef({
    counts,
    onSelect,
    available: countries !== undefined,
  });

  useLayoutEffect(() => {
    latest.current = {
      counts,
      onSelect,
      available: countries !== undefined,
    };
  }, [counts, onSelect, countries]);

  return (
    <GeoJSON
      data={geography}
      style={(feature) => {
        const code = getCountryCode(feature?.properties);
        const count = code ? (counts.get(code) ?? 0) : 0;
        const active = code !== null && code === selectedCountry;

        return {
          className: "tr1fm-country-shape",
          color: active ? "#536151" : "#879083",
          weight: active ? 1.2 : 0.75,
          fillColor: getCountryFill(count),
          fillOpacity: 1,
        };
      }}
      onEachFeature={(feature, layer) => {
        const code = getCountryCode(feature.properties);

        if (!code) return;

        layer.on("click", () => {
          if (gesture.current.moved) return;

          latest.current.onSelect(code);
        });

        layer.bindTooltip(
          () => {
            const count = latest.current.counts.get(code) ?? 0;
            const content = document.createElement("span");

            content.textContent = latest.current.available
              ? `${getCountryName(code)} · ${count.toLocaleString()} stations`
              : getCountryName(code);

            return content;
          },
          {
            sticky: true,
            direction: "top",
            className: "tr1fm-country-tooltip",
          },
        );
      }}
    />
  );
}

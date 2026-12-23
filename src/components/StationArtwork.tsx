import { useState } from "react";

import {
  getStationIdentity,
  getArtworkSources,
} from "../services/stationIdentity";

import type { ArtworkStation } from "../services/stationIdentity";

import "./StationArtwork.css";

type StationArtworkProps = {
  station: ArtworkStation;
  curatedLogoUrl?: string | null;
  size?: number;
};

function ArtworkSurface({
  station,
  sources,
  size,
}: {
  station: ArtworkStation;
  sources: string[];
  size: number;
}) {
  const identity = getStationIdentity(station);

  const [sourceIndex, setSourceIndex] = useState(0);
  const [loadedSource, setLoadedSource] = useState<string | null>(null);

  const source = sources[sourceIndex];

  return (
    <div
      className="station-artwork"
      aria-hidden="true"
      data-variant={identity.variant}
      style={{
        width: size,
        backgroundColor: identity.background,
        color: identity.foreground,
      }}
    >
      <div className="station-artwork-identity">
        <div className="station-artwork-header">
          <span className="station-artwork-country">
            {identity.countryCode ?? ""}
          </span>

          <span className="station-artwork-signal" />
        </div>

        <span className="station-artwork-initials">{identity.initials}</span>

        <div className="station-artwork-scale" />
      </div>

      {source && (
        <img
          key={source}
          className={`station-artwork-image ${
            loadedSource === source ? "is-loaded" : ""
          }`}
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedSource(source)}
          onError={() => {
            setSourceIndex((current) =>
              current === sourceIndex ? current + 1 : current,
            );
          }}
        />
      )}
    </div>
  );
}

export default function StationArtwork({
  station,
  curatedLogoUrl = null,
  size = 64,
}: StationArtworkProps) {
  const sources = getArtworkSources(station, curatedLogoUrl);

  return (
    <ArtworkSurface
      key={JSON.stringify([station.id, sources])}
      station={station}
      sources={sources}
      size={size}
    />
  );
}

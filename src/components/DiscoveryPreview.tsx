import { useState } from "react";
import { useStations } from "../hooks/useStations";
import type { Station } from "../types/station";
import StationArtwork from "./StationArtwork";
import RadioPlayerControls from "./RadioPlayerControls";
import {
  RadioPlayerProvider,
  useRadioPlayer,
} from "../context/RadioPlayerContext";
import WorldMap from "./WorldMap";
import SolarDiscovery from "./SolarDiscovery";
import type { SolarMode } from "../services/solarDiscovery";

import "../styles/DiscoveryPreview.css";

const PAGE_SIZE = 25;

type SearchMode = "tag" | "name";

export default function DiscoveryPreview() {
  return (
    <RadioPlayerProvider>
      <DiscoveryContent />
    </RadioPlayerProvider>
  );
}

function StationDetails({ station }: { station: Station | null }) {
  return (
    <section className="tr1fm-overview" aria-label="Station details">
      <span className="tr1fm-technical">Station details</span>

      {station ? (
        <div className="tr1fm-details">
          <StationArtwork station={station} size={112} />

          <h2>{station.name}</h2>

          <dl>
            <div>
              <dt>Country</dt>
              <dd>{station.country ?? "Unknown"}</dd>
            </div>

            <div>
              <dt>Codec</dt>
              <dd>{station.codec ?? "Unknown"}</dd>
            </div>

            <div>
              <dt>Bitrate</dt>
              <dd>
                {station.bitrateKbps
                  ? `${station.bitrateKbps} kbps`
                  : "Unknown"}
              </dd>
            </div>

            <div>
              <dt>Stream format</dt>
              <dd>
                {station.isHls === true
                  ? "HLS"
                  : station.isHls === false
                    ? "Direct"
                    : "Unknown"}
              </dd>
            </div>

            <div>
              <dt>Location</dt>
              <dd>
                {station.location
                  ? "Coordinates available"
                  : station.countryCode
                    ? "Country-level"
                    : "Unknown"}
              </dd>
            </div>

            <div>
              <dt>Alternate records</dt>
              <dd>{station.alternateStreams?.length ?? 0}</dd>
            </div>
          </dl>

          {station.tags.length > 0 && (
            <div className="tr1fm-tags">
              {station.tags.slice(0, 8).map((tag, index) => (
                <span key={`${tag}-${index}`}>{tag}</span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p>Select a station to view its broadcast information.</p>
      )}
    </section>
  );
}

function DiscoveryContent() {
  const [input, setInput] = useState("jazz");
  const [mode, setMode] = useState<SearchMode>("tag");
  const [resultsOpen, setResultsOpen] = useState(false);
  const [solar, setSolar] = useState<{
    mode: SolarMode;
    at: string;
  }>(() => ({
    mode: "all",
    at: new Date().toISOString(),
  }));

  const [query, setQuery] = useState({
    mode: "tag" as SearchMode,
    text: "jazz",
  });

  const [offset, setOffset] = useState(0);

  const { station: selected, status, tune } = useRadioPlayer();

  const { stations, total, loading, error, hasMore, source, retry } =
    useStations({
      tag: query.mode === "tag" ? query.text : undefined,
      name: query.mode === "name" ? query.text : undefined,
      bitrateMin: 128,
      limit: PAGE_SIZE,
      offset,
      solar: solar.mode,
      solarAt: solar.mode === "all" ? undefined : solar.at,
    });

  return (
    <main className="tr1fm">
      <header className="tr1fm-header">
        <div className="tr1fm-brand">
          <h1>tr-1.fm</h1>
        </div>

        <form
          className="tr1fm-search"
          onSubmit={(event) => {
            event.preventDefault();

            setQuery({
              mode,
              text: input.trim(),
            });

            setOffset(0);
            setResultsOpen(true);

            setSolar((previous) => ({
              ...previous,
              at: new Date().toISOString(),
            }));
          }}
        >
          <select
            aria-label="Search type"
            value={mode}
            onChange={(event) => setMode(event.target.value as SearchMode)}
          >
            <option value="tag">Genre</option>
            <option value="name">Station</option>
          </select>

          <input
            aria-label="Search stations"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Find a frequency"
          />

          <button className="tr1fm-primary" type="submit">
            Search
          </button>
        </form>

        <button
          type="button"
          className="tr1fm-drawer-toggle"
          aria-expanded={resultsOpen}
          aria-controls="station-discovery"
          onClick={() => setResultsOpen((previous) => !previous)}
        >
          {resultsOpen ? "Hide stations" : "Stations"}
        </button>
      </header>

      <div className="tr1fm-workspace" data-results-open={resultsOpen}>
        <div className="tr1fm-geography">
          <WorldMap stations={stations} selected={selected} onTune={tune} />
          <SolarDiscovery
            mode={solar.mode}
            searchedAt={solar.at}
            onChange={(mode) => {
              setSolar({
                mode,
                at: new Date().toISOString(),
              });

              setOffset(0);
              setResultsOpen(true);
            }}
          />
          <details className="tr1fm-map-details">
            <summary>Station information</summary>
            <StationDetails station={selected} />
          </details>
        </div>

        <section
          id="station-discovery"
          className="tr1fm-discovery"
          aria-label="Station discovery"
          hidden={!resultsOpen}
        >
          <div className="tr1fm-results-header tr1fm-technical">
            <span role="status">
              {loading
                ? "Searching..."
                : error
                  ? "Search unavailable"
                  : total !== null
                    ? `${total.toLocaleString()} results`
                    : `${stations.length} results on page`}
            </span>

            <span>{source === "live" ? "Live directory" : "128 kbps+"}</span>
          </div>

          <div className="tr1fm-results" aria-busy={loading}>
            {error && (
              <div className="tr1fm-message" role="alert">
                <p>{error}</p>
                <button onClick={retry}>Try again</button>
              </div>
            )}

            {!loading && !error && stations.length === 0 && (
              <div className="tr1fm-message">
                <p>No matching stations found.</p>
              </div>
            )}

            {stations.map((station) => {
              const isSelected = selected?.id === station.id;

              const isActive =
                isSelected &&
                ["playing", "connecting", "buffering"].includes(status);

              return (
                <article
                  className="tr1fm-station"
                  key={station.id}
                  data-selected={isSelected}
                >
                  <StationArtwork station={station} size={52} />

                  <div>
                    <h3>{station.name}</h3>

                    <p>
                      {station.country ?? "Unknown location"}
                      {" · "}
                      {station.codec ?? "Unknown codec"}
                      {station.bitrateKbps
                        ? ` · ${station.bitrateKbps} kbps`
                        : ""}
                    </p>

                    {station.location && (
                      <p className="tr1fm-station-status">
                        Map location available
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isActive}
                    aria-label={`Tune into ${station.name}`}
                    onClick={() => tune(station)}
                  >
                    {isSelected && status === "playing"
                      ? "On air"
                      : isSelected && status === "connecting"
                        ? "Tuning"
                        : isSelected && status === "buffering"
                          ? "Buffering"
                          : "Tune"}
                  </button>
                </article>
              );
            })}
          </div>

          <nav className="tr1fm-pagination" aria-label="Search results pages">
            <button
              disabled={loading || offset === 0}
              onClick={() =>
                setOffset((previous) => Math.max(0, previous - PAGE_SIZE))
              }
            >
              Previous
            </button>

            <span className="tr1fm-technical">
              Page {Math.floor(offset / PAGE_SIZE) + 1}
            </span>

            <button
              disabled={loading || !hasMore}
              onClick={() => setOffset((previous) => previous + PAGE_SIZE)}
            >
              Next
            </button>
          </nav>
        </section>
      </div>

      <RadioPlayerControls />
    </main>
  );
}

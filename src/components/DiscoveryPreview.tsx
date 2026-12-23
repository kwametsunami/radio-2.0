import { useState } from "react";
import { useStations } from "../hooks/useStations";
import type { Station } from "../types/station";
import StationArtwork from "./StationArtwork";

const PAGE_SIZE = 25;

export default function DiscoveryPreview() {
  const [input, setInput] = useState("jazz");
  const [tag, setTag] = useState("jazz");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Station | null>(null);

  const { stations, total, loading, error, hasMore, source, retry } =
    useStations({
      tag,
      bitrateMin: 128,
      limit: PAGE_SIZE,
      offset,
    });

  return (
    <main
      style={{
        maxWidth: 900,
        margin: "40px auto",
        padding: 24,
      }}
    >
      <h1>TR-1 FM Discovery Preview</h1>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setTag(input.trim());
          setOffset(0);
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Search genres"
        />

        <button type="submit">Search</button>
      </form>

      <p>
        {total === null
          ? "Station discovery"
          : `${total.toLocaleString()} matching stations`}
      </p>

      {source && <p>Source: {source}</p>}

      {loading && <p role="status">Loading stations...</p>}

      {error && (
        <div role="alert">
          <p>{error}</p>
          <button onClick={retry}>Try again</button>
        </div>
      )}

      {!loading && !error && stations.length === 0 && (
        <p>No matching stations found.</p>
      )}

      {selected && (
        <section style={{ margin: "24px 0" }}>
          <h2>{selected.name}</h2>
          <StationArtwork station={selected} size={128} />
          <audio
            key={selected.id}
            controls
            preload="none"
            src={selected.streamUrl}
          />
        </section>
      )}

      <div>
        {stations.map((station) => (
          <article
            key={station.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              padding: "12px 0",
              borderBottom: "1px solid #8885",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <StationArtwork station={station} size={64} />

              <div>
                <h3>{station.name}</h3>

                <p>
                  {station.country ?? "Location unavailable"}
                  {" · "}
                  {station.codec ?? "Unknown codec"}
                  {" · "}
                  {station.bitrateKbps
                    ? `${station.bitrateKbps} kbps`
                    : "Unknown bitrate"}
                </p>

                <small>
                  {station.location
                    ? "Map location available"
                    : station.countryCode
                      ? "Country-level location"
                      : "Unlocated"}
                </small>
              </div>
            </div>

            <button onClick={() => setSelected(station)}>Tune in</button>
          </article>
        ))}
      </div>

      <nav
        style={{
          display: "flex",
          gap: 16,
          marginTop: 24,
        }}
      >
        <button
          disabled={loading || offset === 0}
          onClick={() =>
            setOffset((previous) => Math.max(0, previous - PAGE_SIZE))
          }
        >
          Previous
        </button>

        <span>Page {Math.floor(offset / PAGE_SIZE) + 1}</span>

        <button
          disabled={loading || !hasMore}
          onClick={() => setOffset((previous) => previous + PAGE_SIZE)}
        >
          Next
        </button>
      </nav>
    </main>
  );
}

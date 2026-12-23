import { useRadioPlayer } from "../context/RadioPlayerContext";
import StationArtwork from "./StationArtwork";

const statusLabels = {
  idle: "Standby",
  connecting: "Connecting to station...",
  playing: "On air",
  buffering: "Buffering...",
  stopped: "Stopped",
  error: "Signal unavailable",
};

export default function RadioPlayerControls() {
  const {
    station,
    status,
    error,
    volume,
    muted,
    stop,
    retry,
    setVolume,
    toggleMute,
  } = useRadioPlayer();

  const active =
    status === "playing" || status === "connecting" || status === "buffering";

  return (
    <section
      style={{
        margin: "24px 0",
        padding: 24,
        border: "1px solid #8885",
      }}
    >
      <p role="status">{statusLabels[status]}</p>

      {station ? (
        <>
          <StationArtwork station={station} size={128} />

          <h2>{station.name}</h2>

          <p>
            {station.country ?? "Location unavailable"}
            {" · "}
            {station.codec ?? "Unknown codec"}
            {" · "}
            {station.isHls === true
              ? "HLS"
              : station.isHls === false
                ? "Direct"
                : "Unknown protocol"}
            {station.bitrateKbps
              ? `${station.bitrateKbps} kbps`
              : "Unknown bitrate"}
          </p>
        </>
      ) : (
        <p>Select a station to begin listening.</p>
      )}

      {error && <p role="alert">{error}</p>}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          marginTop: 16,
        }}
      >
        <button
          type="button"
          disabled={!station}
          onClick={active ? stop : retry}
        >
          {active ? "Stop" : status === "error" ? "Retry" : "Play"}
        </button>

        <button type="button" onClick={toggleMute} aria-pressed={muted}>
          Mute
        </button>

        <label>
          Volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            style={{
              width: 120,
              padding: 0,
              margin: "0 12px",
            }}
          />
          {Math.round(volume * 100)}%
        </label>
      </div>
    </section>
  );
}

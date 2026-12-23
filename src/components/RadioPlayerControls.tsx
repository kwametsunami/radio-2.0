import { useRadioPlayer } from "../context/RadioPlayerContext";
import StationArtwork from "./StationArtwork";

const statusLabels = {
  idle: "Standby",
  connecting: "Tuning",
  playing: "On air",
  buffering: "Buffering",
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

  const active = ["playing", "connecting", "buffering"].includes(status);

  return (
    <section
      className="tr1fm-player"
      aria-label="Radio playback controls"
      data-status={status}
    >
      <div className="tr1fm-player-info">
        {station && <StationArtwork station={station} size={48} />}

        <div>
          <div className="tr1fm-player-state tr1fm-technical" role="status">
            <span className="tr1fm-status-light" aria-hidden="true" />
            {statusLabels[status]}
          </div>

          <h2>{station?.name ?? "No station selected"}</h2>
        </div>
      </div>

      <div className="tr1fm-player-controls">
        <button
          type="button"
          className="tr1fm-transport"
          disabled={!station}
          onClick={active ? stop : retry}
        >
          {active ? "Stop" : status === "error" ? "Retry" : "Play"}
        </button>

        <button type="button" aria-pressed={muted} onClick={toggleMute}>
          {muted ? "Unmute" : "Mute"}
        </button>

        <label className="tr1fm-volume">
          Volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
          />
          <span className="tr1fm-technical">{Math.round(volume * 100)}%</span>
        </label>
      </div>

      {error && (
        <p className="tr1fm-player-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import {
  RadioPlayerProvider,
  useRadioPlayer,
} from "../context/RadioPlayerContext";

import type { Station } from "../types/station";

type DiagnosticWindow = Window & {
  __diagnosticStation?: Station;
};

function ProbeStatus({
  status,
  error,
}: {
  status: string;
  error: string | null;
}) {
  return (
    <p
      data-testid="playback-status"
      data-status={status}
      data-error={error ?? ""}
    >
      {status}
      {error && `: ${error}`}
    </p>
  );
}

function NativeProbe({ station }: { station: Station }) {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [status, setStatus] = useState("idle");
  const [error, setError] = useState<string | null>(null);

  function play() {
    const audio = audioRef.current;

    if (!audio) return;

    setError(null);
    setStatus("connecting");

    audio.src = station.streamUrl;
    audio.load();

    audio.play().catch((cause: unknown) => {
      setStatus("error");
      setError(String(cause));
    });
  }

  return (
    <main>
      <h1>Native playback</h1>
      <h2>{station.name}</h2>

      <button id="start" onClick={play}>
        Test stream
      </button>

      <ProbeStatus status={status} error={error} />

      <audio
        ref={audioRef}
        preload="none"
        muted
        onPlaying={() => setStatus("playing")}
        onWaiting={() => setStatus("buffering")}
        onEnded={() => {
          setStatus("error");
          setError("Stream disconnected");
        }}
        onError={() => {
          setStatus("error");
          setError(audioRef.current?.error?.message || "Media error");
        }}
      />
    </main>
  );
}

function EngineProbe({ station }: { station: Station }) {
  const { status, error, muted, toggleMute, tune, stop } = useRadioPlayer();

  return (
    <main>
      <h1>TR-1 FM radio engine</h1>
      <h2>{station.name}</h2>

      <button
        id="start"
        onClick={() => {
          if (!muted) toggleMute();
          tune(station);
        }}
      >
        Test stream
      </button>

      <button onClick={stop}>Stop</button>

      <ProbeStatus status={status} error={error} />
    </main>
  );
}

function PlaybackDiagnostics() {
  const station = (window as DiagnosticWindow).__diagnosticStation;

  const mode = new URLSearchParams(window.location.search).get("mode");

  if (!import.meta.env.DEV || !station) {
    return <p>Run the playback diagnostics script to begin.</p>;
  }

  if (mode === "native") {
    return <NativeProbe station={station} />;
  }

  return (
    <RadioPlayerProvider>
      <EngineProbe station={station} />
    </RadioPlayerProvider>
  );
}

const root = document.getElementById("root");

if (root) {
  createRoot(root).render(<PlaybackDiagnostics />);
}

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Station } from "../types/station";
import {
  getPlaybackAttempts,
  type PlaybackAttempt,
} from "../services/streamCandidates";
import {
  getReconnectDelay,
  getRecoveryRound,
  prioritizeLastWorkingAttempt,
} from "../services/reconnectionPolicy";

import type Hls from "hls.js";

type PlaybackStatus =
  | "idle"
  | "connecting"
  | "playing"
  | "buffering"
  | "stopped"
  | "error";

type PlaybackSession = {
  started: boolean;
  candidates: PlaybackAttempt[];
  index: number;
  recoveryRound: number;
  playingSince: number | null;
};

type RadioPlayerContextValue = {
  station: Station | null;
  status: PlaybackStatus;
  error: string | null;
  volume: number;
  muted: boolean;
  tune: (station: Station) => void;
  stop: () => void;
  retry: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
};

const CONNECTION_TIMEOUT = 20000;

const RadioPlayerContext = createContext<RadioPlayerContextValue | null>(null);

export function RadioPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const sessionRef = useRef<PlaybackSession | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [station, setStation] = useState<Station | null>(null);
  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolumeState] = useState(0.7);
  const [muted, setMuted] = useState(false);

  function clearConnectionTimeout() {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  function releaseStream() {
    sessionRef.current = null;
    clearConnectionTimeout();

    if (reconnectTimerRef.current !== null) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const audio = audioRef.current;

    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
  }

  function resetRecoveryAfterStablePlayback(session: PlaybackSession) {
    if (session.playingSince === null) return;

    session.recoveryRound = getRecoveryRound(
      session.recoveryRound,
      performance.now() - session.playingSince,
    );
  }

  function scheduleReconnect(session: PlaybackSession) {
    resetRecoveryAfterStablePlayback(session);

    const delay = getReconnectDelay(session.recoveryRound);

    if (delay === null) return false;

    const candidates = session.started
      ? prioritizeLastWorkingAttempt(session.candidates, session.index)
      : session.candidates;

    const recoveryRound = session.recoveryRound + 1;

    releaseStream();

    setError(null);
    setStatus("connecting");

    const timer = setTimeout(() => {
      if (reconnectTimerRef.current !== timer) return;

      reconnectTimerRef.current = null;

      startAttempt(candidates, 0, recoveryRound);
    }, delay);

    reconnectTimerRef.current = timer;

    return true;
  }

  function fail(
    session: PlaybackSession,
    message: string,
    allowFallback = true,
  ) {
    if (sessionRef.current !== session) return;

    if (allowFallback) {
      const nextIndex = session.index + 1;

      if (!session.started && nextIndex < session.candidates.length) {
        startAttempt(session.candidates, nextIndex, session.recoveryRound);

        return;
      }

      if (session.started || session.recoveryRound > 0) {
        if (scheduleReconnect(session)) {
          return;
        }
      }
    }

    releaseStream();
    setError(message);
    setStatus("error");
  }

  function startConnectionTimeout(session: PlaybackSession) {
    if (timeoutRef.current !== null) return;

    const totalBudget =
      session.candidates.length > 2 ? 30000 : CONNECTION_TIMEOUT;

    const timeout = session.started
      ? CONNECTION_TIMEOUT
      : totalBudget / session.candidates.length;

    timeoutRef.current = setTimeout(() => {
      fail(session, "The station is taking too long to respond.");
    }, timeout);
  }

  function playCurrent(session: PlaybackSession) {
    const audio = audioRef.current;

    if (!audio || sessionRef.current !== session) return;

    audio.play().catch((cause: unknown) => {
      if (sessionRef.current !== session) return;

      const blocked =
        cause instanceof DOMException && cause.name === "NotAllowedError";

      fail(
        session,
        blocked
          ? "Your browser prevented playback. Try tuning in again."
          : "Unable to play this station.",
        !blocked,
      );
    });
  }

  async function startHls(
    candidate: PlaybackAttempt,
    session: PlaybackSession,
  ) {
    try {
      const { default: Hls } = await import("hls.js");

      if (sessionRef.current !== session) return;

      const audio = audioRef.current;

      if (!audio) return;

      if (!Hls.isSupported()) {
        fail(session, "HLS playback is unsupported in this browser.");
        return;
      }

      const hls = new Hls({
        enableWorker: false,
        backBufferLength: 30,
      });

      hlsRef.current = hls;

      hls.once(Hls.Events.MEDIA_ATTACHED, () => {
        if (sessionRef.current !== session) return;

        hls.loadSource(candidate.url);
      });

      hls.once(Hls.Events.MANIFEST_PARSED, () => {
        if (sessionRef.current !== session) return;

        playCurrent(session);
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        if (sessionRef.current !== session) return;

        if (data.fatal) {
          fail(session, "The HLS stream could not be played.");
        }
      });

      hls.attachMedia(audio);
    } catch {
      if (sessionRef.current !== session) return;

      fail(session, "Unable to initialize HLS playback.");
    }
  }

  function startAttempt(
    candidates: PlaybackAttempt[],
    index: number,
    recoveryRound = 0,
  ) {
    const audio = audioRef.current;
    const candidate = candidates[index];

    if (!audio || !candidate) return;

    releaseStream();

    const session: PlaybackSession = {
      started: false,
      candidates,
      index,
      recoveryRound,
      playingSince: null,
    };

    sessionRef.current = session;

    setError(null);
    setStatus("connecting");

    startConnectionTimeout(session);

    if (candidate.method === "hls-js") {
      void startHls(candidate, session);
      return;
    }

    audio.src = candidate.url;
    audio.load();

    playCurrent(session);
  }

  function tune(nextStation: Station) {
    releaseStream();

    setStation(nextStation);
    setError(null);

    const audio = audioRef.current;

    if (!audio) return;

    const nativeHlsSupported = Boolean(
      audio.canPlayType("application/vnd.apple.mpegurl") ||
      audio.canPlayType("application/x-mpegURL"),
    );

    const candidates = getPlaybackAttempts(nextStation, nativeHlsSupported);

    if (candidates.length === 0) {
      setStatus("error");
      setError("No supported stream address is available.");
      return;
    }

    startAttempt(candidates, 0);
  }

  function stop() {
    releaseStream();
    setError(null);
    setStatus("stopped");
  }

  function retry() {
    if (station) {
      tune(station);
    }
  }

  function setVolume(value: number) {
    if (!Number.isFinite(value)) return;

    const nextVolume = Math.min(1, Math.max(0, value));

    setVolumeState(nextVolume);

    if (audioRef.current) {
      audioRef.current.volume = nextVolume;
    }
  }

  function toggleMute() {
    const audio = audioRef.current;

    if (!audio) return;

    audio.muted = !audio.muted;
    setMuted(audio.muted);
  }

  useEffect(() => {
    const audio = audioRef.current;

    if (audio) {
      audio.volume = 0.7;
    }

    return () => {
      sessionRef.current = null;

      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (audio) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      }
    };
  }, []);

  return (
    <RadioPlayerContext.Provider
      value={{
        station,
        status,
        error,
        volume,
        muted,
        tune,
        stop,
        retry,
        setVolume,
        toggleMute,
      }}
    >
      {children}

      <audio
        ref={audioRef}
        preload="none"
        hidden
        onPlaying={() => {
          const session = sessionRef.current;
          const audio = audioRef.current;

          if (!session || !audio || audio.paused) return;

          session.started = true;

          if (session.playingSince === null) {
            session.playingSince = performance.now();
          }

          clearConnectionTimeout();
          setStatus("playing");
        }}
        onWaiting={() => {
          const session = sessionRef.current;
          const audio = audioRef.current;

          if (!session || !audio || audio.paused) return;

          resetRecoveryAfterStablePlayback(session);

          session.playingSince = null;

          setStatus(session.started ? "buffering" : "connecting");

          startConnectionTimeout(session);
        }}
        onError={() => {
          const session = sessionRef.current;

          if (!session || !audioRef.current?.error) return;

          fail(session, "This stream is unavailable or unsupported.");
        }}
        onEnded={() => {
          const session = sessionRef.current;

          if (!session || !audioRef.current?.ended) return;

          fail(session, "The station disconnected.");
        }}
        onPause={() => {
          const session = sessionRef.current;
          const audio = audioRef.current;

          if (
            session?.started &&
            audio?.paused &&
            !audio.ended &&
            !audio.error
          ) {
            stop();
          }
        }}
      />
    </RadioPlayerContext.Provider>
  );
}

export function useRadioPlayer() {
  const context = useContext(RadioPlayerContext);

  if (!context) {
    throw new Error("useRadioPlayer must be used inside RadioPlayerProvider");
  }

  return context;
}

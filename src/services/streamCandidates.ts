import type { Station } from "../types/station";

export type StreamCandidate = {
  url: string;
  source: "primary" | "original";
  transport: "native" | "hls" | "playlist";
  secure: boolean;
};

type StreamStation = Pick<Station, "streamUrl" | "originalStreamUrl" | "isHls">;

export function getStreamCandidates(station: StreamStation): StreamCandidate[] {
  const candidates: StreamCandidate[] = [];
  const seen = new Set<string>();

  const sources = [
    {
      url: station.streamUrl,
      source: "primary" as const,
    },
    {
      url: station.originalStreamUrl,
      source: "original" as const,
    },
  ];

  for (const source of sources) {
    if (!source.url) continue;

    try {
      const url = new URL(source.url);

      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        seen.has(url.href)
      ) {
        continue;
      }

      seen.add(url.href);

      const pathname = url.pathname.toLowerCase();

      const transport = /\.(m3u|pls|asx|xspf)$/.test(pathname)
        ? "playlist"
        : pathname.endsWith(".m3u8") || station.isHls === true
          ? "hls"
          : "native";

      candidates.push({
        url: url.href,
        source: source.source,
        transport,
        secure: url.protocol === "https:",
      });
    } catch {
      continue;
    }
  }

  return candidates.sort((a, b) => Number(b.secure) - Number(a.secure));
}

export type PlaybackAttempt = StreamCandidate & {
  method: "native" | "hls-js";
};

export function getPlaybackAttempts(
  station: StreamStation,
  nativeHlsSupported: boolean,
): PlaybackAttempt[] {
  return getStreamCandidates(station).flatMap<PlaybackAttempt>((candidate) => {
    if (candidate.transport === "playlist") {
      return [];
    }

    if (candidate.transport === "native") {
      return [
        {
          ...candidate,
          method: "native",
        },
      ];
    }

    if (nativeHlsSupported) {
      return [
        {
          ...candidate,
          method: "native",
        },
        {
          ...candidate,
          method: "hls-js",
        },
      ];
    }

    return [
      {
        ...candidate,
        method: "hls-js",
      },
    ];
  });
}

import type { Station } from "../types/station";

export type StreamCandidate = {
  url: string;
  source: "primary" | "original" | "alternate";
  transport: "native" | "hls" | "playlist";
  secure: boolean;
};

type StreamStation = Pick<
  Station,
  "streamUrl" | "originalStreamUrl" | "isHls" | "alternateStreams"
>;

type StreamSource = {
  url: string | null;
  source: StreamCandidate["source"];
  isHls: boolean | null;
};

export function getStreamCandidates(station: StreamStation): StreamCandidate[] {
  const candidates: StreamCandidate[] = [];
  const seen = new Set<string>();

  const sources: StreamSource[] = [
    {
      url: station.streamUrl,
      source: "primary",
      isHls: station.isHls,
    },
    {
      url: station.originalStreamUrl,
      source: "original",
      isHls: station.isHls,
    },
  ];

  for (const alternate of station.alternateStreams ?? []) {
    sources.push(
      {
        url: alternate.streamUrl,
        source: "alternate",
        isHls: alternate.isHls,
      },
      {
        url: alternate.originalStreamUrl,
        source: "alternate",
        isHls: alternate.isHls,
      },
    );
  }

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
        : pathname.endsWith(".m3u8") || source.isHls === true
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

export const MAX_PLAYBACK_ATTEMPTS = 4;

export function getPlaybackAttempts(
  station: StreamStation,
  nativeHlsSupported: boolean,
): PlaybackAttempt[] {
  return getStreamCandidates(station)
    .flatMap<PlaybackAttempt>((candidate) => {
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
    })
    .slice(0, MAX_PLAYBACK_ATTEMPTS);
}

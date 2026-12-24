import { useEffect, useState } from "react";

import { buildGeographyQuery, fetchGeography } from "../services/geographyApi";

import type { StationSearchQuery } from "../services/stationApi";

import type { GeographyResult } from "../types/geography";

type GeographyState = {
  key: string;
  data: GeographyResult | null;
  error: string | null;
};

export function useGeography(query: StationSearchQuery) {
  const key = buildGeographyQuery(query);

  const [attempt, setAttempt] = useState(0);

  const requestKey = `${key}:${attempt}`;

  const [state, setState] = useState<GeographyState>({
    key: "",
    data: null,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    fetchGeography(key, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;

        setState({
          key: requestKey,
          data,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        setState({
          key: requestKey,
          data: null,
          error: error instanceof Error ? error.message : "Map unavailable",
        });
      });

    return () => controller.abort();
  }, [key, requestKey]);

  const current = state.key === requestKey;

  return {
    data: current ? state.data : null,
    loading: !current,
    error: current ? state.error : null,
    retry: () => setAttempt((value) => value + 1),
  };
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildStationQuery, searchStations } from "../services/stationApi";

import type {
  StationSearchQuery,
  StationSearchResult,
} from "../services/stationApi";

type SearchState = {
  key: string;
  status: "loading" | "success" | "error";
  result: StationSearchResult | null;
  error: string | null;
};

export function useStations(query: StationSearchQuery) {
  const {
    name,
    tag,
    countryCode,
    language,
    bitrateMin,
    limit,
    offset,
    solar,
    solarAt,
  } = query;

  const stableQuery = useMemo(
    () => ({
      name,
      tag,
      countryCode,
      language,
      bitrateMin,
      limit,
      offset,
      solar,
      solarAt,
    }),
    [
      name,
      tag,
      countryCode,
      language,
      bitrateMin,
      limit,
      offset,
      solar,
      solarAt,
    ],
  );

  const [attempt, setAttempt] = useState(0);

  const requestKey = `${buildStationQuery(stableQuery).toString()}:${attempt}`;

  const [state, setState] = useState<SearchState>({
    key: "",
    status: "loading",
    result: null,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    searchStations(stableQuery, {
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted) return;

        setState({
          key: requestKey,
          status: "success",
          result,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        setState({
          key: requestKey,
          status: "error",
          result: null,
          error:
            error instanceof Error
              ? error.message
              : "Unable to retrieve stations",
        });
      });

    return () => controller.abort();
  }, [stableQuery, requestKey]);

  const retry = useCallback(() => {
    setAttempt((previous) => previous + 1);
  }, []);

  const currentState: SearchState =
    state.key === requestKey
      ? state
      : {
          key: requestKey,
          status: "loading",
          result: null,
          error: null,
        };

  return {
    stations: currentState.result?.stations ?? [],
    total: currentState.result?.total ?? null,
    hasMore: currentState.result?.hasMore ?? false,
    source: currentState.result?.source ?? null,
    catalogueUpdatedAt: currentState.result?.catalogueUpdatedAt ?? null,
    loading: currentState.status === "loading",
    error: currentState.error,
    retry,
  };
}

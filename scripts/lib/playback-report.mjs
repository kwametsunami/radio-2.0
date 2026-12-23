export function getStreamHost(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "unknown";
  }
}

export function getPlaybackEvidence(
  outcome,
  responses = [],
  networkErrors = [],
) {
  const lastHttpError = responses.findLast(({ status }) => status >= 400);

  const httpStatus = lastHttpError?.status ?? null;

  let failureCategory = outcome === "success" ? null : outcome;

  if (outcome !== "success") {
    if (httpStatus === 401) {
      failureCategory = "http-unauthorized";
    } else if (httpStatus === 403) {
      failureCategory = "http-forbidden";
    } else if (httpStatus === 404 || httpStatus === 410) {
      failureCategory = "http-not-found";
    } else if (httpStatus === 429) {
      failureCategory = "http-rate-limited";
    } else if (httpStatus >= 500 && httpStatus < 600) {
      failureCategory = "http-server-error";
    } else if (httpStatus !== null) {
      failureCategory = "http-error";
    }
  }

  return {
    httpStatus,
    failureCategory,
    failingHost: lastHttpError?.host ?? null,
    responses,
    networkErrors,
  };
}

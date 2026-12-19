import { buildSearchParams, searchStations } from "../lib/radioBrowser.ts";

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "GET") {
    return Response.json(
      { error: "Method not allowed" },
      {
        status: 405,
        headers: { Allow: "GET" },
      },
    );
  }

  let params: URLSearchParams;

  try {
    const url = new URL(request.url);
    params = buildSearchParams(url.searchParams);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Invalid search parameters",
      },
      { status: 400 },
    );
  }

  try {
    const result = await searchStations(params);

    return Response.json(result);
  } catch {
    return Response.json(
      { error: "Radio discovery is temporarily unavailable" },
      {
        status: 503,
        headers: { "Retry-After": "15" },
      },
    );
  }
}

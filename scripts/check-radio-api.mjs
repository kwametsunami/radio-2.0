import handler from "../netlify/functions/stations.ts";

const request = new Request(
  "http://localhost/stations?tag=jazz&bitrateMin=128&limit=10",
);

const start = performance.now();

const response = await handler(request);
const data = await response.json();

console.log("HTTP status:", response.status);
console.log("Response time:", Math.round(performance.now() - start), "ms");

if (response.ok) {
  console.table(
    data.stations.map((station) => ({
      name: station.name,
      country: station.country,
      bitrate: station.bitrateKbps,
      codec: station.codec,
    })),
  );

  console.log("More results available:", data.hasMore);
} else {
  console.log(data);
  process.exitCode = 1;
}

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { localStationApi } from "./scripts/local-station-api.mjs";

export default defineConfig({
  plugins: [react(), localStationApi()],

  envPrefix: ["VITE_", "REACT_APP_FIREBASE_"],

  server: {
    port: 3000,
  },
});

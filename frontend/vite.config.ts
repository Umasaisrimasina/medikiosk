import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, proxy /api to FastAPI so the browser still sees a single origin.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8000", "/audio": "http://localhost:8000" } },
});

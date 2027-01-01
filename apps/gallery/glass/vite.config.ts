import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [react()],
  publicDir: false,
  envDir: false,
  server: { host: "127.0.0.1", strictPort: true },
});

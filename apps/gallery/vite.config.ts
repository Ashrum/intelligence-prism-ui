import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { gallerySceneSource } from "./scene-source.mjs";

export default defineConfig({
  base: "./",
  plugins: [gallerySceneSource(), react(), tailwindcss()],
});

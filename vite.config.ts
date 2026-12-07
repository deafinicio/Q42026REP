import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  worker: { format: "es" },
  plugins: [tailwind()],
  build: { target: "es2022", chunkSizeWarningLimit: 1800 },
});

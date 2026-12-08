import react from "@vitejs/plugin-react";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { defineConfig } from "vite";

// The Quran recognizer runtime ships inside the app for iOS/Android (Capacitor);
// the web falls back to the pinned CDN copy when these files are missing.
const RECITER_RUNTIME = {
  "node_modules/@huggingface/transformers/dist/transformers.min.js": "transformers.min.js",
  "node_modules/@huggingface/transformers/LICENSE": "LICENSE-transformers",
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs": "ort-wasm-simd-threaded.mjs",
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm": "ort-wasm-simd-threaded.wasm",
};

const copyReciterRuntime = {
  name: "copy-reciter-runtime",
  apply: "build",
  closeBundle() {
    mkdirSync("dist/vendor/transformers", { recursive: true });
    for (const [from, to] of Object.entries(RECITER_RUNTIME)) {
      if (!existsSync(from)) throw new Error(`Missing ${from}; run \`npm ci\` first.`);
      cpSync(from, `dist/vendor/transformers/${to}`);
    }
  },
};

// One build for the web and for Capacitor (iOS/Android read dist/).
export default defineConfig({
  base: "./",
  plugins: [react(), copyReciterRuntime],
  build: {
    outDir: "dist",
    // public/assets keeps the original image and audio paths; bundles go to static/.
    assetsDir: "static",
    sourcemap: false,
    minify: true,
    // Lesson text and the audio index ship in the main bundle so the app works offline.
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: { app: "index.html", privacy: "privacy.html" } },
  },
  server: { port: 8790 },
  test: { environment: "jsdom", include: ["tests/**/*.test.{js,jsx}"], setupFiles: ["tests/setup.js"] },
});

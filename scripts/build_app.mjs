// Copies the web app into dist/ for Capacitor (iOS/Android) and static hosting.
// The app has no bundler: dist/ is the same files the browser loads from the repo
// root, plus the speech recognition runtime from node_modules (run `npm ci` first).
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";

const ENTRIES = ["index.html", "manifest.webmanifest", "sw.js",
  "privacy.html", "src", "assets"];
const RUNTIME = {
  "node_modules/@huggingface/transformers/dist/transformers.min.js": "transformers.min.js",
  "node_modules/@huggingface/transformers/LICENSE": "LICENSE-transformers",
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs": "ort-wasm-simd-threaded.mjs",
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm": "ort-wasm-simd-threaded.wasm",
};

rmSync("dist", { recursive: true, force: true });
for (const entry of ENTRIES) {
  if (!existsSync(entry)) throw new Error(`Missing ${entry}; run from the repository root.`);
  cpSync(entry, `dist/${entry}`, { recursive: true });
}

mkdirSync("dist/vendor/transformers", { recursive: true });
for (const [from, to] of Object.entries(RUNTIME)) {
  if (!existsSync(from)) throw new Error(`Missing ${from}; run \`npm ci\` first.`);
  cpSync(from, `dist/vendor/transformers/${to}`);
}
console.log(`dist/ ready: ${ENTRIES.join(", ")}, vendor/transformers`);

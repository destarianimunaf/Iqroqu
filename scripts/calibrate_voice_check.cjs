// Measures src/voice/analysis.js distances on the bundled recordings.
// Same-sound attempts are simulated with pitch, speed, and noise changes;
// different-sound attempts use other bundled syllables. Requires ffmpeg.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const context = vm.createContext({ window: {}, Math, Float32Array, Float64Array });
for (const file of ["assets/audio/manifest.js", "assets/audio/recordings.js", "src/voice/analysis.js"])
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context);
const audio = context.window.IQRO_AUDIO.entries;
const recordings = context.window.IQRO_RECORDINGS.entries;
const clipFor = (text) => (recordings[text] ? recordings[text].clip : (audio[text] || [])[0]);

function decode(file, filter = "anull") {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", path.join(root, file), "-af", filter, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
}
const features = (samples) => context.voiceFeatures(samples, 16000);
const variants = {
  childPitch: "asetrate=16000*1.35,aresample=16000,atempo=0.74",
  slower: "atempo=0.8",
  faster: "atempo=1.2",
  noisy: "volume=0.6",
};
const texts = process.argv.slice(2).length ? process.argv.slice(2) : ["بَ", "تَ", "جَ", "سَ", "مَ", "بِ", "بُ", "كَ", "نَ", "رَ"];
const same = [];
const byVariant = {};
const different = [];
for (const text of texts) {
  const ref = features(decode(clipFor(text)));
  for (const [name, filter] of Object.entries(variants)) {
    const noise = name === "noisy" ? "anoisesrc=a=0.02:c=pink:r=16000[n];[0:a]adelay=400,apad=pad_dur=0.4,volume=0.6[s];[s][n]amix=inputs=2:duration=first" : null;
    const samples = noise ? decodeComplex(clipFor(text), noise) : decode(clipFor(text), filter);
    const d = context.compareVoice(ref, features(samples)).distance;
    same.push(d);
    (byVariant[name] ||= []).push(d);
  }
  for (const other of texts) {
    if (other === text) continue;
    different.push(context.compareVoice(ref, features(decode(clipFor(other)))).distance);
    // A child saying the wrong syllable: the hardest case to keep out of "benar".
    (byVariant.wrongChild ||= []).push(context.compareVoice(ref, features(decode(clipFor(other), variants.childPitch))).distance);
  }
}
function decodeComplex(file, graph) {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", path.join(root, file), "-filter_complex", graph, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
}
const stats = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(2);
  return { min: at(0), p10: at(0.1), median: at(0.5), p90: at(0.9), max: at(0.999) };
};
console.log(JSON.stringify({ same: stats(same), different: stats(different), ...Object.fromEntries(Object.entries(byVariant).map(([k, v]) => [k, stats(v)])) }, null, 2));

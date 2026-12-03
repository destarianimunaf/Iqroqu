import { resampleVoice } from "./analysis.js";

// Pengenal bacaan Quran untuk ayat: model tarteel-ai whisper-tiny-ar-quran
// (Apache-2.0) berjalan di perangkat lewat transformers.js. Suara anak tidak
// dikirim ke server; hanya model (~40 MB) yang diunduh sekali lalu disimpan browser.
// Hasilnya mencocokkan kata yang terdengar, bukan menilai tajwid atau makhraj.
// iOS/Android builds bundle transformers.js and the ONNX runtime in vendor/
// (copied by scripts/build_app.mjs), so the app never downloads code at runtime.
// The website has no vendor/ folder and loads the same pinned version from jsDelivr.
export const RECITER_VENDOR = "vendor/transformers/";
export const RECITER_CDN = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/";
export const RECITER_MODEL = "Sharjeelbaig/whisper-tiny-ar-quran-onnx";
export const RECITATION_LIMITS = { good: 0.9, close: 0.5, sameWord: 0.7, clearWord: 0.85 };
export let reciterReady = null;
export let reciterLoaded = false;

export async function importReciterLibrary() {
  const vendor = (file) => new URL(RECITER_VENDOR + file, document.baseURI).href;
  try {
    const library = await import(/* @vite-ignore */ vendor("transformers.min.js"));
    library.env.backends.onnx.wasm.wasmPaths = {
      mjs: vendor("ort-wasm-simd-threaded.mjs"),
      wasm: vendor("ort-wasm-simd-threaded.wasm"),
    };
    return library;
  } catch {
    return import(/* @vite-ignore */ RECITER_CDN + "transformers.min.js");
  }
}

export function loadReciter() {
  reciterReady ||= importReciterLibrary()
    .then(({ pipeline }) => {
      return pipeline("automatic-speech-recognition", RECITER_MODEL, {
        dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
      });
    })
    .then((recognize) => {
      reciterLoaded = true;
      return recognize;
    })
    .catch((error) => {
      reciterReady = null;
      throw error;
    });
  return reciterReady;
}

export async function transcribeRecitation(samples, rate) {
  const recognize = await loadReciter();
  const result = await recognize(resampleVoice(samples, rate), {
    language: "ar",
    task: "transcribe",
    // Whisper hears 30 s at a time; long ayahs are read in overlapping windows.
    chunk_length_s: 30,
    stride_length_s: 5,
  });
  return result.text || "";
}

// Uthmani and ordinary spelling differ mostly in how alef is written (dagger
// alef, alef wasla, hamza seats), so those become a plain alef and the other
// marks are dropped (ءَامَنُوا is آمنوا, أَرَءَيْتَ is أرأيت). A final ءا stays two
// letters, so جاءا (they two came) is not read as جاء. Alef itself is kept: قل and قال are different words.
// A dagger alef is sometimes written as a full alef (ٱلْعَٰلَمِينَ, العالمين) and
// sometimes not (إِلَٰهِ, إله), so `daggerAlef: false` gives the other spelling.
export function arabicSkeleton(word, { daggerAlef = true } = {}) {
  return word
    .replace(/ىٰ/g, "ى")
    .replace(/\u0670/g, daggerAlef ? "ا" : "")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640\uFEFF]/g, "")
    .replace(/ءا(?!$)/g, "ا")
    .replace(/ء/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A]/g, "");
}
export const recitationWords = (text) => text.split(/\s+/).map(arabicSkeleton).filter(Boolean);

export function wordSimilarity(a, b) {
  if (a === b) return 1;
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return 1 - row[b.length] / Math.max(a.length, b.length, 1);
}

export const BASMALAH = recitationWords("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ");

// Aligns heard words to the ayah, so each ayah word is found or missed.
// A basmalah printed before a surah's first ayah is optional, and a few extra
// heard words are allowed, but reading a much longer passage is not "benar".
// Returns { level, score, words: [{ text, ok }] } with level benar/hampir/ulang/diam.
export function matchRecitation(expected, heard) {
  // Standalone pause or sajdah marks (e.g. ۛ ۩) have no letters to read.
  const shown = expected
    .replace(/\uFEFF/g, "")
    .split(/\s+/)
    .filter((word) => arabicSkeleton(word));
  const target = shown.map((word) => [arabicSkeleton(word), arabicSkeleton(word, { daggerAlef: false })]);
  const similarity = (spellings, said) =>
    Math.max(...spellings.map((spelling) => wordSimilarity(spelling, said)));
  const said = recitationWords(heard.replace(/<\|[^|]*\|>/g, " "));
  if (!said.length) return { level: "diam", score: 0, words: shown.map((text) => ({ text, ok: false })) };
  const optional =
    target.length > BASMALAH.length && BASMALAH.every((word, i) => target[i].includes(word))
      ? BASMALAH.length
      : 0;
  // A printed word can be heard as two (يَٰٓأَيُّهَا is often written يا أيها), so
  // each ayah word is matched against one heard word or two heard words joined.
  const credit = (i, j, span) => {
    if (j < span) return 0;
    const similar = similarity(target[i - 1], said.slice(j - span, j).join(""));
    return similar >= RECITATION_LIMITS.sameWord ? similar : 0;
  };
  const best = Array.from({ length: target.length + 1 }, () => new Float64Array(said.length + 1));
  for (let i = 1; i <= target.length; i++)
    for (let j = 1; j <= said.length; j++) {
      best[i][j] = Math.max(best[i - 1][j], best[i][j - 1]);
      for (const span of [1, 2]) {
        const hit = credit(i, j, span);
        if (hit) best[i][j] = Math.max(best[i][j], best[i - 1][j - span] + hit);
      }
    }
  const found = new Array(target.length).fill(0);
  let heardMatched = 0;
  for (let i = target.length, j = said.length; i > 0 && j > 0;) {
    const span = [1, 2].find((n) => {
      const hit = credit(i, j, n);
      return hit && best[i][j] === best[i - 1][j - n] + hit;
    });
    if (span) {
      found[i - 1] = credit(i, j, span);
      heardMatched += span;
      i--;
      j -= span;
    } else if (best[i][j] === best[i - 1][j]) i--;
    else j--;
  }
  const required = found.slice(optional);
  const score = required.reduce((sum, value) => sum + value, 0) / Math.max(required.length, 1);
  const extra = said.length - heardMatched;
  // A word that only roughly matches (e.g. أيها for يَٰٓأَيُّهَا, a skipped يا) is shown as missed.
  const clear = (value) => value >= RECITATION_LIMITS.clearWord;
  let level =
    score >= RECITATION_LIMITS.good ? "benar" : score >= RECITATION_LIMITS.close ? "hampir" : "ulang";
  if (level === "benar" && (extra > Math.max(1, required.length / 2) || !required.every(clear)))
    level = "hampir";
  return {
    level,
    score: Math.round(score * 100),
    words: shown.map((text, i) => ({ text, ok: clear(found[i]) || i < optional })),
  };
}

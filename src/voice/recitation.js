// Pengenal bacaan Quran untuk ayat: model tarteel-ai whisper-tiny-ar-quran
// (Apache-2.0) berjalan di perangkat lewat transformers.js. Suara anak tidak
// dikirim ke server; hanya model (~40 MB) yang diunduh sekali lalu disimpan browser.
// Hasilnya mencocokkan kata yang terdengar, bukan menilai tajwid atau makhraj.
const RECITER_LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const RECITER_MODEL = "Sharjeelbaig/whisper-tiny-ar-quran-onnx";
const RECITATION_LIMITS = { good: 0.9, close: 0.5, sameWord: 0.7 };
let reciterReady = null;
let reciterLoaded = false;

function loadReciter() {
  reciterReady ||= import(RECITER_LIBRARY)
    .then(({ pipeline }) =>
      pipeline("automatic-speech-recognition", RECITER_MODEL, {
        dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
      }),
    )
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

async function transcribeRecitation(samples, rate) {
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
// marks are dropped. Alef itself is kept: قل and قال are different words.
// A dagger alef is sometimes written as a full alef (ٱلْعَٰلَمِينَ, العالمين) and
// sometimes not (إِلَٰهِ, إله), so `daggerAlef: false` gives the other spelling.
function arabicSkeleton(word, { daggerAlef = true } = {}) {
  return word
    .replace(/ىٰ/g, "ى")
    .replace(/\u0670/g, daggerAlef ? "ا" : "")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640\uFEFF]/g, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A]/g, "");
}
const recitationWords = (text) => text.split(/\s+/).map(arabicSkeleton).filter(Boolean);

function wordSimilarity(a, b) {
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

const BASMALAH = recitationWords("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ");

// Aligns heard words to the ayah, so each ayah word is found or missed.
// A basmalah printed before a surah's first ayah is optional, and a few extra
// heard words are allowed, but reading a much longer passage is not "benar".
// Returns { level, score, words: [{ text, ok }] } with level benar/hampir/ulang/diam.
function matchRecitation(expected, heard) {
  // Standalone pause or sajdah marks (e.g. ۛ ۩) have no letters to read.
  const shown = expected
    .replace(/\uFEFF/g, "")
    .split(/\s+/)
    .filter((word) => arabicSkeleton(word));
  const target = shown.map((word) => [arabicSkeleton(word), arabicSkeleton(word, { daggerAlef: false })]);
  const similarity = (spellings, said) => Math.max(...spellings.map((spelling) => wordSimilarity(spelling, said)));
  const said = recitationWords(heard.replace(/<\|[^|]*\|>/g, " "));
  if (!said.length) return { level: "diam", score: 0, words: shown.map((text) => ({ text, ok: false })) };
  const optional = target.length > BASMALAH.length && BASMALAH.every((word, i) => target[i].includes(word)) ? BASMALAH.length : 0;
  const best = Array.from({ length: target.length + 1 }, () => new Float64Array(said.length + 1));
  for (let i = 1; i <= target.length; i++)
    for (let j = 1; j <= said.length; j++) {
      const similar = similarity(target[i - 1], said[j - 1]);
      const hit = similar >= RECITATION_LIMITS.sameWord ? similar : 0;
      best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], best[i - 1][j - 1] + hit);
    }
  const found = new Array(target.length).fill(0);
  for (let i = target.length, j = said.length; i > 0 && j > 0; ) {
    const similar = similarity(target[i - 1], said[j - 1]);
    if (similar >= RECITATION_LIMITS.sameWord && best[i][j] === best[i - 1][j - 1] + similar) {
      found[i - 1] = similar;
      i--;
      j--;
    } else if (best[i][j] === best[i - 1][j]) i--;
    else j--;
  }
  const required = found.slice(optional);
  const score = required.reduce((sum, value) => sum + value, 0) / Math.max(required.length, 1);
  const matched = found.filter(Boolean).length;
  const extra = said.length - matched;
  let level = score >= RECITATION_LIMITS.good ? "benar" : score >= RECITATION_LIMITS.close ? "hampir" : "ulang";
  if (level === "benar" && extra > Math.max(1, required.length / 2)) level = "hampir";
  return {
    level,
    score: Math.round(score * 100),
    words: shown.map((text, i) => ({ text, ok: found[i] > 0 || i < optional })),
  };
}

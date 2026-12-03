// Perbandingan suara anak dengan rekaman contoh. Semua dihitung di perangkat.
// Bentuk bunyi (MFCC) dibandingkan dengan DTW, panjang bacaan dari bagian bersuara.
// Ini perkiraan untuk menyemangati anak, bukan penilaian makhraj atau tajwid.
export const VOICE_RATE = 16000;
export const VOICE_FRAME = 400; // 25 ms
export const VOICE_HOP = 160; // 10 ms
export const VOICE_FFT = 512;
export const VOICE_MELS = 26;
export const VOICE_CEPSTRA = 12;
export const VOICE_RANGE = 1e-2; // 20 dB below the loudest band
// Calibrated with scripts/calibrate_voice_check.cjs against the bundled recordings.
export const VOICE_LIMITS = { good: 5.5, close: 8, shortest: 0.5, longest: 2.2, minVoiced: 0.12 };

export function resampleVoice(samples, rate) {
  if (rate === VOICE_RATE) return Float32Array.from(samples);
  const ratio = rate / VOICE_RATE;
  const out = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < out.length; i++) {
    // Average the source span so higher-rate microphones do not alias.
    const start = Math.floor(i * ratio);
    const end = Math.max(start + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end && j < samples.length; j++) sum += samples[j];
    out[i] = sum / (end - start);
  }
  return out;
}

export function fftPower(frame) {
  const re = new Float64Array(VOICE_FFT);
  const im = new Float64Array(VOICE_FFT);
  re.set(frame);
  for (let i = 1, j = 0; i < VOICE_FFT; i++) {
    let bit = VOICE_FFT >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let size = 2; size <= VOICE_FFT; size <<= 1) {
    const step = (-2 * Math.PI) / size;
    for (let start = 0; start < VOICE_FFT; start += size)
      for (let k = 0; k < size / 2; k++) {
        const cos = Math.cos(step * k);
        const sin = Math.sin(step * k);
        const a = start + k;
        const b = a + size / 2;
        const tr = re[b] * cos - im[b] * sin;
        const ti = re[b] * sin + im[b] * cos;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
  }
  const power = new Float64Array(VOICE_FFT / 2 + 1);
  for (let i = 0; i < power.length; i++) power[i] = re[i] * re[i] + im[i] * im[i];
  return power;
}

export const melBank = (() => {
  const mel = (hz) => 2595 * Math.log10(1 + hz / 700);
  const hz = (m) => 700 * (10 ** (m / 2595) - 1);
  const low = mel(80);
  const high = mel(7600);
  const edges = Array.from({ length: VOICE_MELS + 2 }, (_, i) =>
    Math.floor(((VOICE_FFT + 1) * hz(low + ((high - low) * i) / (VOICE_MELS + 1))) / VOICE_RATE),
  );
  return Array.from({ length: VOICE_MELS }, (_, m) => {
    const weights = new Float64Array(VOICE_FFT / 2 + 1);
    for (let k = edges[m]; k < edges[m + 1]; k++)
      weights[k] = (k - edges[m]) / (edges[m + 1] - edges[m] || 1);
    for (let k = edges[m + 1]; k < edges[m + 2]; k++)
      weights[k] = (edges[m + 2] - k) / (edges[m + 2] - edges[m + 1] || 1);
    return weights;
  });
})();
export const hannWindow = Float64Array.from(
  { length: VOICE_FRAME },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (VOICE_FRAME - 1)),
);

// Returns per-frame cepstra of the voiced part only, plus its duration in seconds.
export function voiceFeatures(samples, rate) {
  const audio = resampleVoice(samples, rate);
  const mels = [];
  const energy = [];
  for (let start = 0; start + VOICE_FRAME <= audio.length; start += VOICE_HOP) {
    const frame = new Float64Array(VOICE_FRAME);
    let sum = 0;
    for (let i = 0; i < VOICE_FRAME; i++) {
      // Pre-emphasis keeps consonant detail that tells ba from ta.
      const value = audio[start + i] - 0.97 * (audio[start + i - 1] || 0);
      frame[i] = value * hannWindow[i];
      sum += audio[start + i] * audio[start + i];
    }
    const power = fftPower(frame);
    mels.push(
      melBank.map((weights) => {
        let total = 0;
        for (let k = 0; k < power.length; k++) total += weights[k] * power[k];
        return total;
      }),
    );
    energy.push(10 * Math.log10(sum / VOICE_FRAME + 1e-12));
  }
  if (!mels.length) return { frames: [], seconds: 0 };
  // Background noise per band comes from the quietest tenth of the recording
  // and is subtracted, so a fan or a busy room does not look like speech.
  const quiet = energy
    .map((db, i) => [db, i])
    .sort((x, y) => x[0] - y[0])
    .slice(0, Math.max(1, Math.floor(mels.length / 10)));
  const noise = Array.from(
    { length: VOICE_MELS },
    (_, m) => quiet.reduce((sum, [, i]) => sum + mels[i][m], 0) / quiet.length,
  );
  const floor = quiet.reduce((sum, [db]) => sum + db, 0) / quiet.length;
  const peak = Math.max(...energy);
  // Voiced: within 35 dB of the loudest frame and clearly above the room.
  const voiced = energy.map((db) => db > Math.max(peak - 35, floor + 6, -55));
  const first = voiced.indexOf(true);
  const last = voiced.lastIndexOf(true);
  if (first < 0) return { frames: [], seconds: 0 };
  const speech = mels.slice(first, last + 1);
  // A shared floor below the loudest band hides whatever noise is left, the
  // same way for a clean reference and a noisy attempt.
  const ceiling = Math.max(...speech.map((bands) => Math.max(...bands)));
  const kept = speech.map((bands) => {
    const logMel = bands.map((e, m) => Math.log(Math.max(e - 1.5 * noise[m], 0) + ceiling * VOICE_RANGE));
    const cepstra = new Float64Array(VOICE_CEPSTRA);
    for (let c = 1; c <= VOICE_CEPSTRA; c++)
      for (let m = 0; m < VOICE_MELS; m++)
        cepstra[c - 1] += logMel[m] * Math.cos((Math.PI * c * (m + 0.5)) / VOICE_MELS);
    return cepstra;
  });
  // Per-recording mean removal cancels microphone and room colouring.
  const mean = new Float64Array(VOICE_CEPSTRA);
  kept.forEach((f) => f.forEach((v, i) => (mean[i] += v / kept.length)));
  kept.forEach((f) => f.forEach((_, i) => (f[i] -= mean[i])));
  const seconds = voiced.slice(first, last + 1).filter(Boolean).length * (VOICE_HOP / VOICE_RATE);
  return { frames: kept, seconds };
}

// Average frame distance along the cheapest time alignment of the two voices.
export function dtwDistance(a, b) {
  const n = a.length;
  const m = b.length;
  const band = Math.max(Math.abs(n - m), Math.ceil(Math.max(n, m) * 0.4));
  let previous = new Float64Array(m + 1).fill(Infinity);
  let previousSteps = new Float64Array(m + 1);
  previous[0] = 0;
  for (let i = 1; i <= n; i++) {
    const current = new Float64Array(m + 1).fill(Infinity);
    const steps = new Float64Array(m + 1);
    const centre = Math.round((i * m) / n);
    for (let j = Math.max(1, centre - band); j <= Math.min(m, centre + band); j++) {
      let cost = 0;
      for (let c = 0; c < VOICE_CEPSTRA; c++) cost += (a[i - 1][c] - b[j - 1][c]) ** 2;
      cost = Math.sqrt(cost);
      const options = [
        [previous[j - 1], previousSteps[j - 1]],
        [previous[j], previousSteps[j]],
        [current[j - 1], steps[j - 1]],
      ];
      const [best, count] = options.reduce((x, y) => (y[0] < x[0] ? y : x));
      current[j] = best + cost;
      steps[j] = count + 1;
    }
    previous = current;
    previousSteps = steps;
  }
  return previous[m] / (previousSteps[m] || 1);
}

// level: "benar", "hampir", "ulang", or "diam" when no voice was heard.
export function compareVoice(reference, attempt) {
  if (attempt.seconds < VOICE_LIMITS.minVoiced || !attempt.frames.length)
    return { level: "diam", score: 0, length: 0 };
  const distance = dtwDistance(reference.frames, attempt.frames);
  const length = attempt.seconds / Math.max(reference.seconds, 0.05);
  const score = Math.round(
    100 *
      Math.max(
        0,
        Math.min(
          1,
          (VOICE_LIMITS.close * 1.5 - distance) / (VOICE_LIMITS.close * 1.5 - VOICE_LIMITS.good * 0.6),
        ),
      ),
  );
  const lengthOk = length >= VOICE_LIMITS.shortest && length <= VOICE_LIMITS.longest;
  let level = "ulang";
  if (distance <= VOICE_LIMITS.good && lengthOk) level = "benar";
  else if (distance <= VOICE_LIMITS.close) level = "hampir";
  return { level, score, length, distance };
}

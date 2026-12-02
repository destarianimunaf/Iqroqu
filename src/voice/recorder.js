// Mikrofon dan contoh suara untuk fitur Tirukan.
// Suara anak hanya diproses di perangkat ini: tidak dikirim dan tidak disimpan.
const VOICE_CONSENT_KEY = "iqroqu-voice-consent-v1";
const VOICE_BEST_KEY = "iqroqu-voice-v1";
const VOICE_RANK = { diam: 0, ulang: 1, hampir: 2, benar: 3 };
const voiceReferences = new Map();
let voiceContext = null;

function voiceSupported() {
  return !!(
    navigator.mediaDevices?.getUserMedia &&
    window.MediaRecorder &&
    (window.AudioContext || window.webkitAudioContext)
  );
}
// Only a single bundled recording can be compared. Device text-to-speech has
// no clip, and multi-syllable cards play several clips in a row.
function voiceTargetClip(text, reference) {
  const clips = audioExamples(text, reference);
  return clips?.length === 1 ? clips[0] : null;
}
function getVoiceContext() {
  if (!voiceContext) voiceContext = new (window.AudioContext || window.webkitAudioContext)();
  if (voiceContext.state === "suspended") voiceContext.resume().catch(() => {});
  return voiceContext;
}
function decodeVoiceBuffer(arrayBuffer) {
  const context = getVoiceContext();
  return new Promise((resolve, reject) => {
    const done = (buffer) => {
      const samples = new Float32Array(buffer.length);
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const channel = buffer.getChannelData(c);
        for (let i = 0; i < channel.length; i++) samples[i] += channel[i] / buffer.numberOfChannels;
      }
      resolve({ samples, rate: buffer.sampleRate });
    };
    // Older Safari only supports the callback form.
    const promise = context.decodeAudioData(arrayBuffer, done, reject);
    if (promise?.catch) promise.catch(reject);
  });
}
function loadVoiceReference(clip) {
  if (!voiceReferences.has(clip))
    voiceReferences.set(
      clip,
      fetch(clip)
        .then((response) => {
          if (!response.ok) throw new Error("reference " + response.status);
          return response.arrayBuffer();
        })
        .then(decodeVoiceBuffer)
        .then(({ samples, rate }) => voiceFeatures(samples, rate))
        .catch((error) => {
          voiceReferences.delete(clip);
          throw error;
        }),
    );
  return voiceReferences.get(clip);
}
function openMicrophone() {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
}
function closeMicrophone(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}
// Records until stop() or the time limit. onLevel receives a 0–1 loudness.
function recordFromStream(stream, seconds, onLevel) {
  const recorder = new MediaRecorder(stream);
  const chunks = [];
  const context = getVoiceContext();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const wave = new Uint8Array(analyser.fftSize);
  let frame = 0;
  const meter = () => {
    analyser.getByteTimeDomainData(wave);
    let sum = 0;
    for (const value of wave) sum += ((value - 128) / 128) ** 2;
    onLevel?.(Math.min(1, Math.sqrt(sum / wave.length) * 6));
    frame = requestAnimationFrame(meter);
  };
  const limit = setTimeout(stop, seconds * 1000);
  const done = new Promise((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = (event) => reject(event.error || event);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/mp4" });
      blob
        .arrayBuffer()
        .then(decodeVoiceBuffer)
        .then((audio) => resolve({ ...audio, url: URL.createObjectURL(blob) }), reject);
    };
  });
  function stop() {
    clearTimeout(limit);
    cancelAnimationFrame(frame);
    source.disconnect();
    if (recorder.state !== "inactive") recorder.stop();
  }
  recorder.start();
  meter();
  return { stop, done };
}
function hasVoiceConsent() {
  try {
    return localStorage.getItem(VOICE_CONSENT_KEY) === "yes";
  } catch (_) {
    return false;
  }
}
function giveVoiceConsent() {
  try {
    localStorage.setItem(VOICE_CONSENT_KEY, "yes");
  } catch (_) {}
}
// Keeps only the best level per card, never the audio itself.
function voiceBest(key) {
  try {
    return JSON.parse(localStorage.getItem(VOICE_BEST_KEY) || "{}")[key] || null;
  } catch (_) {
    return null;
  }
}
function saveVoiceResult(key, level) {
  if (!key) return;
  try {
    const all = JSON.parse(localStorage.getItem(VOICE_BEST_KEY) || "{}");
    if ((VOICE_RANK[level] || 0) > (VOICE_RANK[all[key]] || 0)) all[key] = level;
    localStorage.setItem(VOICE_BEST_KEY, JSON.stringify(all));
  } catch (_) {}
}

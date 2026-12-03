// One Tirukan attempt cycle: listen to the example, record, then grade.
// UI-free so the flow can be tested; the React stage only draws each step.
import { speak, stopSpeech } from "../lib/audio.js";
import { playButtonSound } from "../lib/effects.js";
import { compareVoice, voiceFeatures } from "./analysis.js";
import { loadReciter, matchRecitation, reciterLoaded, transcribeRecitation } from "./recitation.js";
import {
  closeMicrophone,
  getVoiceContext,
  giveVoiceConsent,
  hasVoiceConsent,
  loadVoiceReference,
  openMicrophone,
  recordFromStream,
  saveVoiceResult,
  voiceSupported,
  voiceTargetClip,
} from "./recorder.js";

let active = null;

export function stopEcho() {
  active?.dispose();
  active = null;
}

function errorMessage(error) {
  const name = error?.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Mikrofon belum diizinkan. Izinkan mikrofon untuk IqroQu di pengaturan browser, lalu coba lagi.";
  if (name === "NotFoundError") return "Mikrofon tidak ditemukan di perangkat ini.";
  if (name === "ReciterError")
    return "Pendengar ayat Raqi belum terunduh. Sambungkan internet sekali, lalu coba lagi.";
  return "Rekamannya belum berhasil. Coba sekali lagi, ya.";
}

// target: { text, reference?, key, onResult? }. onStep(step, data) redraws the stage;
// onLevel(level) reports microphone loudness from 0 to 1 while recording.
export function createEchoSession(target, { onStep, onLevel }) {
  stopEcho();
  const clip = voiceTargetClip(target.text, target.reference);
  let run = 0;
  let stream = null;
  let take = null;
  let attemptUrl = null;
  let mine = null;
  let exampleOn = false;
  let disposed = false;
  const draw = (step, data) => !disposed && onStep(step, data);

  const release = () => {
    take?.stop();
    take = null;
    closeMicrophone(stream);
    stream = null;
  };
  const stopMine = () => mine?.pause();
  const playTarget = () => {
    stopMine();
    exampleOn = true;
    return new Promise((resolve) =>
      speak(
        target.text,
        () => {
          exampleOn = false;
          resolve();
        },
        undefined,
        target.reference,
      ),
    );
  };

  async function go() {
    if (!voiceSupported())
      return draw("error", "Perangkat ini belum bisa merekam. Coba Safari atau Chrome terbaru.");
    if (!clip) return draw("error", "Contoh rekaman untuk bacaan ini belum ada.");
    getVoiceContext(); // Unlock audio while the tap is still a user gesture.
    const current = ++run;
    release();
    try {
      const referenceReady = loadVoiceReference(clip);
      // Ayahs are checked word by word with the Quran recognizer; it starts
      // downloading while the example plays.
      const reciter = target.reference ? loadReciter() : null;
      reciter?.catch(() => {});
      // The example plays before the microphone opens, so phones keep full
      // speaker volume and the example is never recorded as the child's voice.
      draw("listen");
      await playTarget();
      const reference = await referenceReady;
      if (current !== run) return;
      stream = await openMicrophone();
      if (current !== run) return release();
      const seconds = Math.min(90, Math.max(3, reference.seconds * 2 + 1.5));
      take = recordFromStream(stream, seconds, onLevel);
      draw("record", seconds);
      const recorded = await take.done;
      release();
      if (current !== run) return URL.revokeObjectURL(recorded.url);
      draw("think", Boolean(reciter && !reciterLoaded));
      await new Promise((resolve) => setTimeout(resolve, 40)); // Paint first.
      const attempt = voiceFeatures(recorded.samples, recorded.rate);
      let result = compareVoice(reference, attempt);
      if (reciter && result.level !== "diam") {
        const heard = await transcribeRecitation(recorded.samples, recorded.rate).catch((cause) => {
          URL.revokeObjectURL(recorded.url);
          throw Object.assign(new Error("Quran recognizer unavailable"), { name: "ReciterError", cause });
        });
        if (current !== run) return URL.revokeObjectURL(recorded.url);
        result = matchRecitation(target.text, heard);
      }
      if (attemptUrl) URL.revokeObjectURL(attemptUrl);
      attemptUrl = recorded.url;
      saveVoiceResult(target.key, result.level);
      draw("result", result);
      if (result.level === "benar") playButtonSound?.();
      target.onResult?.(result);
    } catch (error) {
      release();
      if (current !== run) return;
      draw("error", errorMessage(error));
    }
  }

  const session = {
    firstStep: hasVoiceConsent() ? "start" : "consent",
    allow() {
      giveVoiceConsent();
      draw("start");
    },
    go,
    stop: () => take?.stop(),
    listen() {
      run++;
      release();
      playTarget();
    },
    playMine() {
      if (!attemptUrl) return;
      stopSpeech();
      mine = mine || new Audio();
      mine.src = attemptUrl;
      mine.play().catch(() => {});
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      run++;
      release();
      stopMine();
      if (exampleOn) stopSpeech();
      if (attemptUrl) URL.revokeObjectURL(attemptUrl);
      if (active === session) active = null;
    },
  };
  active = session;
  return session;
}

import { describe, expect, test } from "vitest";
import { compareVoice, voiceFeatures } from "../src/voice/analysis.js";
import { voiceLengthTip } from "../src/voice/echo-game.js";
import { matchRecitation } from "../src/voice/recitation.js";
import { bootApp } from "./helpers/app.js";

// A voiced sweep whose pitch path depends only on normalised time, so the
// same "word" can be said faster or slower without changing its shape.
function sweep({ from, to, seconds, rate = 16000, noise = 0, pad = 0.3 }) {
  const voiced = Math.round(seconds * rate);
  const padding = Math.round(pad * rate);
  const out = new Float32Array(voiced + padding * 2);
  let phase = 0;
  let seed = 7;
  for (let i = 0; i < out.length; i++) {
    seed = (seed * 16807) % 2147483647;
    const hiss = noise * ((seed / 2147483647) * 2 - 1);
    const j = i - padding;
    if (j < 0 || j >= voiced) {
      out[i] = hiss;
      continue;
    }
    const t = j / voiced;
    phase += (2 * Math.PI * (from + (to - from) * t)) / rate;
    out[i] =
      0.5 *
        Math.sin(Math.PI * t) *
        (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase)) +
      hiss;
  }
  return out;
}

describe("syllable check", () => {
  const reference = voiceFeatures(sweep({ from: 300, to: 1400, seconds: 0.6 }), 16000);
  const grade = (samples, rate = 16000) => compareVoice(reference, voiceFeatures(samples, rate));

  test("grades the same sound, a different sound, and silence", () => {
    expect(grade(sweep({ from: 300, to: 1400, seconds: 0.6 }))).toMatchObject({ level: "benar", score: 100 });
    expect(grade(sweep({ from: 300, to: 1400, seconds: 0.8, noise: 0.01 })).level).toBe("benar");
    expect(grade(sweep({ from: 1400, to: 300, seconds: 0.6 })).level).toBe("ulang");
    expect(grade(new Float32Array(16000)).level).toBe("diam");
    const short = grade(sweep({ from: 300, to: 1400, seconds: 0.2 }));
    expect(short.length).toBeLessThan(0.7);
    expect(voiceLengthTip(short)).toMatch(/lebih pendek/);
  });

  test("resamples 44.1 and 48 kHz microphones to the same timeline", () => {
    const a = voiceFeatures(sweep({ from: 300, to: 1400, seconds: 0.6, rate: 48000 }), 48000);
    const b = voiceFeatures(sweep({ from: 300, to: 1400, seconds: 0.6, rate: 44100 }), 44100);
    const result = compareVoice(a, b);
    expect(result.level).toBe("benar");
    expect(Math.abs(result.length - 1)).toBeLessThan(0.05);
  });
});

describe("ayah check", () => {
  test("matches recognized words regardless of spelling marks", () => {
    const ayah = "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ";
    expect(matchRecitation(ayah, "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ").level).toBe("benar");
    const half = matchRecitation(ayah, "الْحَمْدُ لِلَّهِ");
    expect(half.level).toBe("hampir");
    expect(half.words.map((word) => word.ok)).toEqual([true, true, false, false]);
    expect(matchRecitation(ayah, "قُلْ هُوَ اللَّهُ أَحَدٌ").level).toBe("ulang");
    expect(matchRecitation(ayah, "").level).toBe("diam");
  });

  test("treats a printed basmalah as optional but not a longer passage", () => {
    const first = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ";
    expect(matchRecitation(first, "قُلْ هُوَ اللَّهُ أَحَدٌ").level).toBe("benar");
    expect(matchRecitation(first, "<|ar|><|transcribe|> بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ").level).toBe(
      "benar",
    );
    expect(matchRecitation("ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ").level).toBe("hampir");
  });

  test("keeps alef, so a changed word is not accepted", () => {
    const heard = matchRecitation("قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ", "قَالَ أَعُوذُ بِرَبِّ النَّاسِ");
    expect(heard.level).toBe("hampir");
    expect(heard.words[0].ok).toBe(false);
    expect(
      matchRecitation("ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ", "ذَلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ هُدًى لِلْمُتَّقِينَ").level,
    ).toBe("benar");
  });

  test("flags a word skipped inside a joined printed word", () => {
    const ayah = "قُلْ يَٰٓأَيُّهَا ٱلْكَٰفِرُونَ";
    const skipped = matchRecitation(ayah, "قُلْ أَيُّهَا الْكَافِرُونَ");
    expect(skipped.level).toBe("hampir");
    expect(skipped.words[1].ok).toBe(false);
    expect(matchRecitation(ayah, "قُلْ يَا أَيُّهَا الْكَافِرُونَ").level).toBe("benar");
    expect(matchRecitation("إِلَّا ٱلَّذِينَ ءَامَنُوا۟", "إِلَّا الَّذِينَ آمَنُوا").level).toBe("benar");
    expect(matchRecitation("إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", "إِذَا جَاءَا نَصْرُ اللَّهِ وَالْفَتْحُ").level).toBe("hampir");
    expect(matchRecitation("إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ").level).toBe("benar");
    expect(matchRecitation("أَرَءَيْتَ ٱلَّذِى يُكَذِّبُ بِٱلدِّينِ", "أَرَأَيْتَ الَّذِي يُكَذِّبُ بِالدِّينِ").level).toBe("benar");
  });

  test("accepts a dagger alef written either way", () => {
    expect(matchRecitation("إِلَٰهِ ٱلنَّاسِ", "إِلَهِ النَّاسِ").level).toBe("benar");
    expect(matchRecitation("رَبِّ ٱلْعَٰلَمِينَ", "رَبِّ الْعَالَمِينَ").level).toBe("benar");
  });
});

describe("Tirukan and Gema Raqi", () => {
  async function voiceApp() {
    const boot = await bootApp();
    (await boot.load("family/profiles.js")).addChild({ name: "Aisyah", age: "6-8", avatar: 0 });
    return { ...boot, recorder: await boot.load("voice/recorder.js") };
  }

  test("only the best level is stored, never audio, and consent is remembered", async () => {
    const { recorder } = await voiceApp();
    expect(recorder.hasVoiceConsent()).toBe(false);
    recorder.giveVoiceConsent();
    expect(recorder.hasVoiceConsent()).toBe(true);
    recorder.saveVoiceResult("latihan:huruf-a:1", "hampir");
    recorder.saveVoiceResult("latihan:huruf-a:1", "ulang");
    expect(recorder.voiceBest("latihan:huruf-a:1")).toBe("hampir");
    recorder.saveVoiceResult("latihan:huruf-a:1", "benar");
    expect(JSON.parse(localStorage.getItem("iqroqu-voice-v1"))).toEqual({ "latihan:huruf-a:1": "benar" });
  });

  test("Tirukan appears on cards and ayahs with a bundled recording", async () => {
    const { app, show, load } = await voiceApp();
    await show("lesson", (state) =>
      Object.assign(state, { category: "latihan", jilidId: "huruf-a", cardIndex: 1 }),
    );
    expect(app.querySelector("#btnEcho")).not.toBeNull();
    const { APP_DATA } = await load("data/lessons.js");
    const learning = await load("lib/learning.js");
    learning.setReader({ turn: "open" });
    await show("reader", (state) =>
      Object.assign(state, { category: "quran", jilidId: APP_DATA.quran.modules[0].id, cardIndex: 0 }),
    );
    expect(app.querySelector("#btnEcho")).not.toBeNull();
    expect(app.querySelector(".scrap-cover")).not.toBeNull();
    expect(learning.readerTurn).toBe("");
  });

  test("Gema Raqi picks five recorded syllables", async () => {
    const { load, run, recorder } = await voiceApp();
    const { ACTIVITY_TYPES } = await load("data/adventures.js");
    const { state } = await load("lib/state.js");
    const { startEchoGame } = await load("voice/echo-game.js");
    expect(ACTIVITY_TYPES.some((a) => a.id === "echo")).toBe(true);
    await run(() => {
      state.view = "main";
      startEchoGame();
    });
    expect(state.view).toBe("echo");
    expect(state.echo.cards).toHaveLength(5);
    expect(state.echo.cards.every((card) => recorder.voiceTargetClip(card.arab))).toBe(true);
    expect(state.echo.returnTo).toBe("main");
  });

  test("without a microphone the Tirukan panel explains instead of failing", async () => {
    const { run, click, load, recorder } = await voiceApp();
    recorder.giveVoiceConsent();
    const { openEchoPanel } = await load("voice/echo-panel.js");
    await run(() => openEchoPanel({ text: "بَ", latin: "BA", key: "test" }));
    expect(document.querySelector("#echoSheet .echo-stage").dataset.step).toBe("start");
    await click("#echoSheet .echo-mic");
    expect(document.querySelector("#echoSheet .echo-stage").dataset.step).toBe("error");
    expect(document.querySelector("#echoSheet").textContent).toMatch(/belum bisa merekam/);
    await click("#echoSheet .echo-close");
    expect(document.querySelector("#echoSheet")).toBeNull();
  });
});

// Kartu belajar dan transisi setelah "Aku bisa!". Peta modul ada di World.jsx.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { render } from "../app/store.js";
import { GameIcon, Rich, WorldIcon } from "../components/Icons.jsx";
import { Mascot, Screen, SuccessScene } from "../components/Layout.jsx";
import AudioNote from "../components/AudioNote.jsx";
import { APP_DATA } from "../data/lessons.js";
import {
  audioExamples,
  audioSourceDescription,
  audioSourceLabel,
  cycleArabicVoice,
  playLessonAudio,
  primeSpeech,
  showAudioNote,
  stopSpeech,
} from "../lib/audio.js";
import { arabSizeClass } from "../lib/cards.js";
import {
  beginLessonAdvance,
  getProgress,
  lessonAdvanceId,
  markCardSeen,
  scheduleGameStep,
  state,
} from "../lib/state.js";
import { openEchoPanel } from "../voice/echo-panel.js";
import { voiceTargetClip } from "../voice/recorder.js";

// Set by "Aku bisa!" so the next card slides in.
let flowInNext = false;

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function Lesson() {
  const mod = APP_DATA[state.category].modules.find((m) => m.id === state.jilidId);
  const index = state.cardIndex;
  const kartu = mod.kartu[index];
  const prog = getProgress(state.category, mod.id);
  const isLast = index === mod.kartu.length - 1;
  const hasExample = Boolean(audioExamples(kartu.arab));
  const canEcho = Boolean(voiceTargetClip(kartu.arab));
  const [advancing, setAdvancing] = useState(false);
  const [flowIn] = useState(() => flowInNext);
  const bisa = useRef(null);

  useLayoutEffect(() => {
    if (!flowIn) return;
    flowInNext = false;
    bisa.current?.focus({ preventScroll: true });
  }, [flowIn]);
  // Map, continue, favorites, Previous, Next and "Aku bisa" all land here.
  // During a real tap, play() runs before the gesture expires.
  useEffect(() => playLessonAudio(kartu.arab), [kartu.arab]);

  const goCard = (step) => {
    if (advancing) return;
    state.cardIndex += step;
    render();
  };
  const toGames = () => {
    if (advancing) return;
    state.view = "gamehub";
    render();
  };
  const iCanDoIt = () => {
    if (advancing) return;
    setAdvancing(true);
    const advanceId = beginLessonAdvance();
    stopSpeech();
    if (!isLast) primeSpeech();
    markCardSeen(state.category, mod.id, index);
    scheduleGameStep(
      () => {
        if (advanceId !== lessonAdvanceId) return;
        if (isLast) state.view = "gamehub";
        else {
          state.cardIndex += 1;
          flowInNext = true;
        }
        render();
        if (isLast)
          requestAnimationFrame(() => document.getElementById("tileQuiz")?.focus({ preventScroll: true }));
      },
      prefersReducedMotion() ? 0 : 1100,
    );
  };

  const cardClass = ["flashcard", flowIn && "card-flow-in", advancing && "card-flow-out"]
    .filter(Boolean)
    .join(" ");
  return (
    <Screen title={mod.judul} inlineAudioNote>
      <Mascot message={mod.tujuan} />
      <div
        className="progress-dots"
        role="status"
        aria-live="polite"
        aria-label={`Kartu ${index + 1} dari ${mod.kartu.length}`}
      >
        {mod.kartu.map((_, i) => (
          <span
            key={i}
            className={`dot ${i === index ? "active" : prog.seen.includes(i) ? "done" : ""}`}
          ></span>
        ))}
      </div>
      <div className={cardClass}>
        <Rich as="div" className={`arabic ${arabSizeClass(kartu.arab)}`} html={kartu.arab} />
        <Rich as="div" className="latin" html={kartu.latin} />
        <Rich as="div" className="ket" html={kartu.ket} />
        <button
          className="speaker-btn"
          id="btnSpeak"
          aria-label="Dengarkan pelafalan"
          disabled={advancing}
          onClick={() => playLessonAudio(kartu.arab)}
        >
          <GameIcon name="sound" />
        </button>
        <div className="audio-tools-row">
          <button
            className="audio-tool-btn"
            id="btnSlow"
            disabled={advancing}
            onClick={() => playLessonAudio(kartu.arab, 0.42)}
          >
            <GameIcon name="slow" /> Pelan-pelan
          </button>
          <button
            className="audio-tool-btn"
            id="btnVoice"
            disabled={advancing}
            onClick={() =>
              hasExample ? showAudioNote(audioSourceDescription(kartu.arab)) : cycleArabicVoice()
            }
          >
            <GameIcon name="sound" /> {hasExample ? "Tentang suara" : "Ganti suara"}
          </button>
          {canEcho && (
            <button
              className="audio-tool-btn voice-tool"
              id="btnEcho"
              disabled={advancing}
              onClick={() =>
                openEchoPanel({
                  text: kartu.arab,
                  latin: kartu.latin,
                  key: `${state.category}:${mod.id}:${index}`,
                })
              }
            >
              <WorldIcon name="mic" /> Tirukan
            </button>
          )}
        </div>
        <div className="audio-source" id="lessonAudioSource">
          {audioSourceLabel(kartu.arab)}
        </div>
      </div>
      <div
        className="lesson-success"
        id="lessonSuccess"
        role="status"
        aria-live="polite"
        hidden={!advancing || prefersReducedMotion()}
      >
        <SuccessScene />
        <strong>Hebat! Kamu bisa!</strong>
        <small>{isLast ? "Ayo ke arena main!" : "Lanjut petualangan, yuk!"}</small>
      </div>
      <AudioNote />
      <div className="aku-bisa-row">
        <button className="btn btn-ok" id="btnBisa" ref={bisa} disabled={advancing} onClick={iCanDoIt}>
          {advancing ? (
            isLast ? (
              "Hebat! Ayo main!"
            ) : (
              "Hebat! Lanjut yuk…"
            )
          ) : (
            <>
              <GameIcon name="check" /> {prog.seen.includes(index) ? "Sudah aku pelajari" : "Aku bisa!"}
            </>
          )}
        </button>
      </div>
      <div className="nav-row">
        <button
          className="btn btn-secondary"
          id="btnPrev"
          disabled={index === 0 || advancing}
          onClick={() => goCard(-1)}
        >
          <GameIcon name="arrowLeft" /> Sebelumnya
        </button>
        {isLast ? (
          <button className="btn btn-primary" id="btnGame" disabled={advancing} onClick={toGames}>
            Main yuk! <GameIcon name="game" />
          </button>
        ) : (
          <button className="btn btn-primary" id="btnNext" disabled={advancing} onClick={() => goCard(1)}>
            Selanjutnya <GameIcon name="arrow" />
          </button>
        )}
      </div>
    </Screen>
  );
}

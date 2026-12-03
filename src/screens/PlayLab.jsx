// Tiga permainan huruf tanpa timer, loop animasi, atau penilaian pelafalan.
import { useState } from "react";
import { render } from "../app/store.js";
import { WorldIcon } from "../components/Icons.jsx";
import { Screen, SuccessScene } from "../components/Layout.jsx";
import { ACTIVITY_TYPES } from "../data/adventures.js";
import { PRACTICE_VOWELS } from "../data/practice.js";
import { answerLab, nextLabRound, startPlayLab } from "../games/playlab.js";
import { playLessonAudio } from "../lib/audio.js";
import { goTo, rewardChallenge } from "../lib/learning.js";
import { state } from "../lib/state.js";

function LabResult({ lab, meta }) {
  useState(() => {
    if (!lab.rewarded) {
      lab.xp = rewardChallenge("playlab:" + lab.type, lab.score, lab.rounds.length);
      lab.rewarded = true;
    }
  });
  const again = () => {
    const returnTo = lab.returnTo;
    startPlayLab(lab.type);
    state.lab.returnTo = returnTo;
  };
  return (
    <Screen title={meta.title}>
      <div className="celebrate lab-result">
        <div className="celebrate-card">
          <SuccessScene />
          <h3>Jejak baru, makin hebat!</h3>
          <p>
            {lab.score} dari {lab.rounds.length} putaran tepat tanpa bantuan.
          </p>
          <small>
            {lab.xp
              ? `+${lab.xp} XP untuk peningkatanmu`
              : "Boleh ulangi lagi. XP hanya untuk skor terbaik baru."}
          </small>
          <button className="btn btn-primary" id="labAgain" onClick={again}>
            Main lagi <WorldIcon name="repeat" />
          </button>
          <button className="btn btn-secondary" id="labDone" onClick={() => goTo(lab.returnTo)}>
            Pilih permainan <WorldIcon name="arrow" />
          </button>
        </div>
      </div>
    </Screen>
  );
}

function labPrompt(lab) {
  if (lab.type === "harakat") return "Masuk rumah bunyi yang mana?";
  if (lab.type === "different") return "Temukan satu yang berbeda";
  return lab.reveal ? "Ingat urutannya dari kanan" : "Susun jejak dari ingatanmu";
}

export default function PlayLab() {
  const lab = state.lab;
  const meta = ACTIVITY_TYPES.find((a) => a.id === lab.type);
  if (lab.index >= lab.rounds.length) return <LabResult lab={lab} meta={meta} />;
  const round = lab.rounds[lab.index];
  const recall = lab.type === "recall";
  const hide = () => {
    lab.reveal = false;
    render();
  };
  const isCorrect = (option, i) =>
    lab.type === "harakat" ? option === round.correct : lab.type === "different" && i === round.correct;

  return (
    <Screen title={meta.title}>
      <div className="challenge-meter">
        <span>Huruf & ingatan</span>
        <progress value={lab.index + (lab.answered ? 1 : 0)} max={lab.rounds.length}></progress>
        <span>
          {lab.index + 1}/{lab.rounds.length}
        </span>
      </div>
      <section className="lab-board">
        <h1>{labPrompt(lab)}</h1>
        {recall && (
          <div className="lab-memory" dir="rtl" aria-label="Urutan huruf dari kanan ke kiri">
            {round.sequence.map((card, i) => (
              <span key={i} className="lab-letter" lang="ar">
                {lab.reveal || i < lab.picked.length ? card.arab : "؟"}
              </span>
            ))}
          </div>
        )}
        {recall && lab.reveal && (
          <button className="btn btn-primary" id="labHide" onClick={hide}>
            Aku ingat, tutup hurufnya
          </button>
        )}
        {lab.type === "harakat" && (
          <>
            <div className="lab-target" lang="ar" dir="rtl">
              {round.target.arab}
            </div>
            <button className="mini-action" id="btnSpeak" onClick={() => playLessonAudio(round.target.arab)}>
              <WorldIcon name="sound" /> Dengarkan
            </button>
          </>
        )}
        {(!recall || !lab.reveal) && (
          <div className={`lab-options lab-options-${lab.type}`}>
            {round.options.map((option, i) => {
              const correct = isCorrect(option, i);
              const used = recall && lab.picked.includes(option);
              const verdict =
                lab.answered && correct
                  ? "correct"
                  : lab.answered && lab.chosen === i && !correct
                    ? "wrong"
                    : "";
              return (
                <button
                  key={i}
                  className={`lab-choice ${verdict} ${used ? "used" : ""}`}
                  disabled={lab.answered || used}
                  onClick={() => answerLab(i)}
                  {...(lab.type !== "harakat" ? { lang: "ar", dir: "rtl" } : {})}
                >
                  {lab.type === "harakat" ? (
                    <>
                      <b>{option}</b>
                      <span>{PRACTICE_VOWELS[i].name}</span>
                    </>
                  ) : (
                    option.arab
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>
      <div className="lab-bottom">
        <p role="status">
          {lab.answered
            ? recall
              ? "Tiga huruf sudah kembali ke tempatnya."
              : round.target.ket
            : "Tanpa timer. Boleh berpikir pelan-pelan."}
        </p>
        <button className="btn btn-primary" id="labNext" disabled={!lab.answered} onClick={nextLabRound}>
          {lab.index + 1 === lab.rounds.length ? "Lihat hasilku" : "Putaran berikutnya"}{" "}
          <WorldIcon name="arrow" />
        </button>
      </div>
    </Screen>
  );
}

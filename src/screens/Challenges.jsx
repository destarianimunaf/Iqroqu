// Ujian mini lintas topik dan dua variasi permainan tambahan.
// Hasil latihan bukan sertifikasi kemampuan. XP hanya untuk peningkatan skor.
import { useEffect, useState } from "react";
import { chooseAge } from "../app/actions.js";
import { render } from "../app/store.js";
import { Rich, WorldIcon } from "../components/Icons.jsx";
import { Screen } from "../components/Layout.jsx";
import { AGE_GROUPS, TOPIC_META } from "../data/adventures.js";
import { IMG_MASCOT } from "../data/images.js";
import { answerChallenge, startAgeExam } from "../games/challenges.js";
import { playLessonAudio, primeSpeech } from "../lib/audio.js";
import { arabSizeClass } from "../lib/cards.js";
import { ageGroup, challengeScores, goTo, rewardChallenge } from "../lib/learning.js";
import { state } from "../lib/state.js";

export function Exams() {
  const best = challengeScores();
  const selected = ageGroup();
  const record = best["age:" + selected.id];
  return (
    <Screen title="Pulau tantangan">
      <div className="section-intro">
        <span className="eyebrow">SUDAH SEJAUH APA LANGKAHMU?</span>
        <h1>Petualangan kecil, kejutan baru</h1>
        <p>Ujian mini campuran. Tanpa waktu, tanpa kehilangan nyawa.</p>
      </div>
      <div className="age-tabs" aria-label="Pilih kelompok usia">
        {AGE_GROUPS.map((a) => (
          <button
            key={a.id}
            className={`age-tab ${selected.id === a.id ? "selected" : ""}`}
            aria-pressed={selected.id === a.id}
            onClick={() => chooseAge(a.id)}
          >
            <WorldIcon name={a.icon} /> {a.label}
          </button>
        ))}
      </div>
      <section className="exam-island" style={{ "--island-color": selected.color }}>
        <div className="exam-illustration" aria-hidden="true">
          <span className="exam-hill"></span>
          <WorldIcon name={selected.icon} />
          <img src={IMG_MASCOT} alt="" />
        </div>
        <div className="exam-description">
          <span className="eyebrow">TANTANGAN USIA {selected.label.toUpperCase()}</span>
          <h2>{selected.title}</h2>
          <p>{selected.description}</p>
          <div className="exam-meta">
            <span>{selected.count} soal campuran</span>
            <span>{record ? `Terbaik: ${record.score}/${selected.count}` : "Boleh coba berkali-kali"}</span>
          </div>
          <button className="btn btn-primary" id="startAgeExam" onClick={() => startAgeExam(selected.id)}>
            Mulai tantanganku <WorldIcon name="arrow" />
          </button>
        </div>
      </section>
      <p className="quiet-note">
        Usia hanya panduan. Orang tua boleh memilih kelompok lain. Ini latihan, bukan ujian kelulusan.
      </p>
    </Screen>
  );
}

function ChallengeResult({ c }) {
  useState(() => {
    if (!c.rewarded) {
      c.xp = rewardChallenge(c.key, c.score, c.questions.length);
      c.rewarded = true;
    }
  });
  const perfect = c.score === c.questions.length;
  return (
    <Screen title={c.title}>
      <section className="challenge-result">
        <img src={IMG_MASCOT} alt="Raqi merayakan langkahmu" />
        <div>
          <span className="eyebrow">SATU LAGI PETUALANGANMU</span>
          <h1>Kamu sudah mencoba!</h1>
          <div className="result-score">
            {c.score}
            <span> / {c.questions.length}</span>
          </div>
          <p>
            {perfect
              ? "Semua pasangan kamu temukan. Masyaallah!"
              : "Yang belum tepat bisa kita pelajari lagi, pelan-pelan."}
          </p>
          <small>
            {c.xp ? `+${c.xp} XP untuk peningkatanmu` : "XP diberikan saat skor terbaikmu bertambah."}
          </small>
          <button className="btn btn-primary" id="challengeDone" onClick={() => goTo(c.returnTo)}>
            Kembali menjelajah <WorldIcon name="arrow" />
          </button>
        </div>
      </section>
    </Screen>
  );
}

const EYEBROW = { sound: "PASANG TELINGAMU", missing: "LENGKAPI CERITANYA" };

export function Challenge() {
  const c = state.challenge;
  const q = c.questions[c.index];
  const answered = c.chosen !== null;
  useEffect(() => {
    if (q?.speech && !answered) playLessonAudio(q.speech, undefined, q.speechReference);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (c.index >= c.questions.length) return <ChallengeResult c={c} />;

  const arabicOptions = q.mode === "sound" || q.arabicOptions;
  const arabic = arabicOptions ? { lang: "ar", dir: "rtl" } : {};
  const next = () => {
    if (c.chosen === null) return;
    c.index++;
    c.chosen = null;
    render();
  };
  return (
    <Screen title={c.title}>
      <div className="challenge-meter">
        <span>{TOPIC_META[q.category].title}</span>
        <progress value={c.index + (answered ? 1 : 0)} max={c.questions.length}></progress>
        <span>
          {c.index + 1}/{c.questions.length}
        </span>
      </div>
      <section className={`challenge-play ${c.type === "balloon" ? "balloon-play" : ""}`}>
        <span className="eyebrow">{EYEBROW[q.mode] || "JADI DETEKTIF KECIL"}</span>
        <h1>{q.prompt}</h1>
        {q.display ? (
          <Rich
            as="div"
            className={`challenge-arab ${arabSizeClass(q.display)}`}
            lang="ar"
            dir="rtl"
            html={q.display}
          />
        ) : (
          <div className="listen-illustration" aria-hidden="true">
            <WorldIcon name="sound" />
          </div>
        )}
        {q.speech && (
          <button
            className="listen-again mini-action"
            id="btnSpeak"
            onClick={() => {
              primeSpeech();
              playLessonAudio(q.speech, undefined, q.speechReference);
            }}
          >
            <WorldIcon name="sound" /> {q.mode === "sound" ? "Dengarkan lagi" : "Dengarkan petunjuk"}
          </button>
        )}
        <div className={`challenge-options ${arabicOptions ? "arabic-options" : ""}`}>
          {q.options.map((option, i) => {
            const verdict = !answered ? "" : option === q.correct ? "correct" : c.chosen === i ? "wrong" : "";
            return (
              <Rich
                key={i}
                as="button"
                className={`challenge-option ${verdict}`}
                disabled={answered}
                onClick={() => answerChallenge(i)}
                html={option}
                {...arabic}
              />
            );
          })}
        </div>
      </section>
      <div className="challenge-bottom">
        <Rich
          as="p"
          className="challenge-explanation"
          {...(answered && q.mode === "missing" ? { lang: "ar", dir: "rtl" } : {})}
          html={answered ? q.explanation : "Tak perlu buru-buru. Dengarkan dan perhatikan."}
        />
        <button className="btn btn-primary" id="challengeNext" disabled={!answered} onClick={next}>
          {c.index + 1 === c.questions.length ? "Lihat hasilku" : "Lanjutkan"} <WorldIcon name="arrow" />
        </button>
      </div>
    </Screen>
  );
}

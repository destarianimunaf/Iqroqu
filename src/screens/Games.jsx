// Menu permainan, lima mini-game, dan layar hasil. Aturan permainan ada di src/games/rounds.js.
import { useEffect, useState } from "react";
import { showAnswerFeedback } from "../app/feedback.js";
import { render } from "../app/store.js";
import { startActivity } from "../app/actions.js";
import { GameIcon, Rich, WorldIcon } from "../components/Icons.jsx";
import { Mascot, Pager, Screen, SuccessScene } from "../components/Layout.jsx";
import { ACTIVITY_TYPES } from "../data/adventures.js";
import { MASKOT_KATA } from "../data/categories.js";
import { APP_DATA } from "../data/lessons.js";
import { audioSourceLabel, primeSpeech, speak, stopSpeech } from "../lib/audio.js";
import { arabSizeClass, learningLabel, pick, pickDistractors, shuffle } from "../lib/cards.js";
import { pageItems } from "../lib/learning.js";
import { addXP, getXP, scheduleGameStep, state } from "../lib/state.js";
import {
  CELEB_START,
  CELEB_TITLE,
  continueLearning,
  onMatchCardClick,
  startQuiz,
  startSheet,
} from "../games/rounds.js";

const currentModule = () => APP_DATA[state.category].modules.find((m) => m.id === state.jilidId);
const hearts = (left) => "❤️".repeat(left) + "🤍".repeat(3 - left);
const stars = (count) => "⭐".repeat(count);

// XP is given once per finished game, the first time its result shows.
function useGrantXP(game, amount) {
  useState(() => {
    if (!game.xpGiven) {
      addXP(amount);
      game.xpGiven = true;
    }
  });
}

function backToGames() {
  state.view = "gamehub";
  render();
}

const TILE_IDS = {
  quiz: "tileQuiz",
  match: "tileMatch",
  tf: "tileTF",
  order: "tileOrder",
  sheet: "tileSheet",
};

export function GameHub() {
  const cat = APP_DATA[state.category];
  const mod = currentModule();
  return (
    <Screen title={mod.judul + " · Main"}>
      <div className="section-intro">
        <span className="eyebrow">SATU TOPIK, BANYAK CARA MAIN</span>
        <h1>Latihan jadi petualangan</h1>
        <Rich as="p" html={`${mod.judul} · Pilih permainanmu, lalu coba Ujian usia.`} />
      </div>
      <div className="game-grid">
        {pageItems("gamehub", ACTIVITY_TYPES).map((a) => (
          <button
            key={a.id}
            className={`game-tile ${a.id}`}
            id={TILE_IDS[a.id] || "tile-" + a.id}
            disabled={a.id === "order" && mod.kartu.length < 3}
            onClick={() => startActivity(a.id)}
          >
            <div className="icon">
              <WorldIcon name={a.icon} />
            </div>
            <h3>{a.id === "quiz" ? cat.quizLabel : a.title}</h3>
            <p>{a.id === "quiz" ? cat.quizDesc : a.description}</p>
          </button>
        ))}
      </div>
      <Pager id="gamehub" count={ACTIVITY_TYPES.length} />
    </Screen>
  );
}

// ---------------- Susun Urutan ----------------
export function Order() {
  const mod = currentModule();
  const o = state.order;
  if (o.done) {
    const placedRight = o.picks.filter((idx, i) => idx === o.correctOrder[i]).length;
    const right = placedRight === o.total;
    const starCount = right ? 3 : placedRight >= Math.ceil(o.total / 2) ? 2 : 1;
    return (
      <Celebration
        mod={mod}
        kind="order"
        game={o}
        xp={o.total * 3 + starCount * 2}
        result={{ stars: starCount, right }}
      />
    );
  }
  const choose = (idx) => {
    if (o.reveal || o.picks.includes(idx)) return;
    const correct = idx === o.correctOrder[o.picks.length];
    o.picks.push(idx);
    if (o.picks.length >= o.total) o.reveal = true;
    render();
    speak(mod.kartu[idx].arab);
    showAnswerFeedback(correct, [`.order-chip[data-idx="${idx}"]`]);
    if (o.reveal)
      scheduleGameStep(() => {
        o.done = true;
        render({ preserveSpeech: true });
      }, 1400);
  };
  return (
    <Screen title={mod.judul + " · Urutkan"}>
      <Mascot message="Ketuk kartu sesuai urutan yang benar, dari pertama sampai terakhir ya! 🔢" />
      <div className="order-tip">
        {o.reveal ? "Ini urutan pilihanmu:" : `Langkah ke-${o.picks.length + 1} dari ${o.total}`}
      </div>
      <div className="order-grid" id="orderGrid" style={{ "--order-count": o.total }}>
        {o.display.map((idx) => {
          const card = mod.kartu[idx];
          const longCard = card.arab.length > 35 || card.latin.length > 30;
          const placedAt = o.picks.indexOf(idx);
          const placed = placedAt !== -1;
          const verdict =
            o.reveal && placed ? (placedAt === o.correctOrder.indexOf(idx) ? " right" : " wrong") : "";
          return (
            <button
              key={idx}
              className={`order-chip ${placed ? "placed" : ""}${verdict}`}
              data-idx={idx}
              disabled={o.reveal || placed}
              onClick={() => choose(idx)}
            >
              <Rich
                as="div"
                className={`oc-arab ${longCard ? "oc-topic" : ""}`}
                html={longCard ? learningLabel(card) : card.arab}
              />
              {!longCard && <Rich as="div" className="oc-latin" html={card.latin} />}
              <span className="oc-badge">{placed ? placedAt + 1 : "?"}</span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

// ---------------- Lembar Latihan ----------------
export function Sheet() {
  const mod = currentModule();
  const s = state.sheet;
  const total = s.questions.length;
  const answered = s.questions.filter((q) => q.chosen !== null).length;
  const benar = s.questions.filter((q) => q.chosen === q.cardIdx).length;
  const persen = Math.round((benar / total) * 100);
  const bintang = persen >= 90 ? 3 : persen >= 60 ? 2 : 1;
  const page = s.page || 0;
  if (s.submitted && !s.xpGiven) {
    addXP(benar * 3 + bintang * 2);
    s.xpGiven = true;
  }
  const turn = (step) => {
    s.page = page + step;
    render();
  };
  const choose = (qi, optIdx) => {
    s.questions[qi].chosen = optIdx;
    render();
  };
  const submit = () => {
    if (s.submitted) return;
    s.submitted = true;
    render();
    const allCorrect = s.questions.every((q) => q.chosen === q.cardIdx);
    showAnswerFeedback(
      allCorrect,
      [],
      allCorrect ? "Hebat! Semua jawaban benar!" : "Sudah diperiksa. Yuk, lihat koreksinya!",
    );
  };
  return (
    <Screen title={mod.judul + " · Lembar Latihan"}>
      <Mascot
        message={
          s.submitted
            ? "Sudah selesai dikoreksi! Lihat hasilnya di atas ya 📝"
            : "Kerjakan tiap nomor, lalu tekan Periksa Jawaban kalau sudah selesai semua! ✏️"
        }
      />
      {s.submitted && (
        <div className="ws-stamp">
          <Rich html={`NILAI ${persen} ${stars(bintang)}${"☆".repeat(3 - bintang)}`} />
          <div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>
            Benar {benar} dari {total} soal
          </div>
        </div>
      )}
      <div className="worksheet-paper">
        <div className="worksheet-holes">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i}></span>
          ))}
        </div>
        <Rich as="div" className="ws-title" html={`📝 Lembar Latihan — ${mod.judul}`} />
        <div className="ws-instruction">
          Lingkari (tap) jawaban A/B/C/D yang paling tepat untuk tiap nomor ya!
        </div>
        {s.questions.slice(page, page + 1).map((q) => {
          const i = page;
          const kartu = mod.kartu[q.cardIdx];
          const right = q.chosen === q.cardIdx;
          return (
            <div className="ws-q" key={i}>
              <div className="ws-q-head">
                <span className={`ws-q-num ${s.submitted ? (right ? "correct" : "wrong") : ""}`}>
                  {s.submitted ? (right ? "✓" : "✗") : i + 1}
                </span>
                <Rich className={`ws-q-arab ${arabSizeClass(kartu.arab)}`} html={kartu.arab} />
              </div>
              <div className="ws-options">
                {q.options.map((optIdx, oi) => {
                  let cls = q.chosen === optIdx ? "selected" : "";
                  if (s.submitted) {
                    if (optIdx === q.cardIdx) cls += " correct";
                    else if (q.chosen === optIdx) cls += " wrong";
                  }
                  return (
                    <button
                      key={optIdx}
                      className={`ws-opt ${cls}`}
                      disabled={s.submitted}
                      onClick={() => choose(i, optIdx)}
                    >
                      <b>{["A", "B", "C", "D"][oi]}.</b> <Rich html={learningLabel(mod.kartu[optIdx])} />
                    </button>
                  );
                })}
              </div>
              {s.submitted && (
                <Rich
                  as="p"
                  className="ws-result"
                  html={`Soal ${i + 1}: ${right ? "Benar" : "Belum tepat"}. Jawaban: ${learningLabel(kartu)}`}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="worksheet-pagination">
        <button
          className="round-control"
          id="sheetPrev"
          disabled={page === 0}
          aria-label="Soal sebelumnya"
          onClick={() => turn(-1)}
        >
          <WorldIcon name="left" />
        </button>
        <span>
          Soal {page + 1} / {total}
        </span>
        <button
          className="round-control"
          id="sheetNext"
          disabled={page + 1 >= total}
          aria-label="Soal berikutnya"
          onClick={() => turn(1)}
        >
          <WorldIcon name="arrow" />
        </button>
      </div>
      <div className="ws-submit-row">
        {s.submitted ? (
          <>
            <button className="btn btn-primary" id="btnSheetUlangi" onClick={() => startSheet(mod.id)}>
              <Rich html="Kerjakan Lagi 🔁" />
            </button>
            <button
              className="btn btn-secondary"
              id="btnSheetGameLain"
              style={{ marginTop: 10 }}
              onClick={backToGames}
            >
              <Rich html="Main Game Lain 🎮" />
            </button>
          </>
        ) : (
          <>
            <button className="btn btn-ok" id="btnSheetSubmit" disabled={answered < total} onClick={submit}>
              Periksa Jawaban ✓
            </button>
            <p style={{ fontSize: 12, color: "#8A7F9C", fontWeight: 700, marginTop: 8 }}>
              {answered === total
                ? "Semua sudah dijawab, yuk periksa!"
                : `Jawab semua nomor dulu ya (${answered}/${total})`}
            </p>
          </>
        )}
      </div>
    </Screen>
  );
}

// ---------------- Benar atau Salah ----------------
export function TrueFalse() {
  const mod = currentModule();
  const t = state.tf;
  const [chosen, setChosen] = useState(null);
  // The last wrong answer stays on screen until the next step shows the results.
  const outOfHearts = t.hearts <= 0 && !t.answered;
  if (t.index >= t.total || outOfHearts)
    return (
      <Celebration
        mod={mod}
        kind="tf"
        game={t}
        xp={t.score * 4 + (outOfHearts ? 0 : 5)}
        result={{ score: t.score, total: t.total, kehabisan: outOfHearts }}
      />
    );
  const r = t.rounds[t.index];
  const kartu = mod.kartu[r.idx];
  const answer = (value) => {
    if (t.answered) return;
    t.answered = true;
    setChosen(value);
    const right = value === r.isTrue;
    if (right) t.score += 1;
    else t.hearts -= 1;
    showAnswerFeedback(right, [value ? ".tf-yes" : ".tf-no"]);
    scheduleGameStep(() => {
      t.index += 1;
      t.answered = false;
      render();
    }, 1300);
  };
  return (
    <Screen title={mod.judul + " · Benar/Salah"}>
      <Mascot message="Perhatikan baik-baik, lalu tebak: benar atau salah? ⚡" />
      <Rich
        as="div"
        className="hearts-row"
        aria-label={`Sisa ${t.hearts} dari 3 nyawa`}
        style={{ textAlign: "center" }}
        html={hearts(t.hearts)}
      />
      <div className="quiz-question" style={{ textAlign: "center", marginBottom: 6 }}>
        Soal {t.index + 1} dari {t.total}
      </div>
      <div className="tf-card">
        <Rich as="div" className={`tf-arab ${arabSizeClass(kartu.arab)}`} html={kartu.arab} />
        <Rich
          as="div"
          className="tf-latin"
          html={learningLabel(mod.kartu.find((card) => card.latin === r.shownLatin))}
        />
        <div className="tf-hint">Apakah petunjuk di atas cocok dengan bacaan Arabnya?</div>
      </div>
      <div className="tf-buttons">
        <button className="tf-btn tf-yes" disabled={chosen !== null} onClick={() => answer(true)}>
          <Rich html="Benar ✅" />
        </button>
        <button className="tf-btn tf-no" disabled={chosen !== null} onClick={() => answer(false)}>
          <Rich html="Salah ❌" />
        </button>
      </div>
      <div className="quiz-feedback" id="quizFeedback" style={{ textAlign: "center" }}></div>
      <div style={{ textAlign: "center", marginTop: 10 }}>
        <Rich className="quiz-score" html={`⭐ ${t.score}/${t.total}`} />
      </div>
    </Screen>
  );
}

// ---------------- Kuis dengar/baca ----------------
export function Quiz() {
  const cat = APP_DATA[state.category];
  const mod = currentModule();
  const q = state.quiz;
  const outOfHearts = q.hearts <= 0 && !q.answered;
  const finished = q.index >= q.total || outOfHearts;
  const cardIdx = q.pool[q.index];
  const [options] = useState(() =>
    finished ? [] : shuffle([cardIdx, ...pickDistractors(mod.kartu, cardIdx, 3)]),
  );
  const [chosen, setChosen] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const isAudio = cat.quizMode !== "text";
  const kartu = mod.kartu[cardIdx];

  const say = () => {
    stopSpeech();
    setSpeaking(true);
    speak(kartu.arab, () => setSpeaking(false));
  };
  // The question starts right after the tap that opened it.
  useEffect(() => {
    if (!finished && isAudio) say();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (finished)
    return (
      <Celebration
        mod={mod}
        kind="quiz"
        game={q}
        xp={q.score * 4 + (outOfHearts ? 0 : 5)}
        result={{ score: q.score, total: q.total, kehabisan: outOfHearts }}
      />
    );

  const answer = (idx) => {
    if (q.answered) return;
    q.answered = true;
    if (isAudio) {
      stopSpeech();
      primeSpeech();
    }
    setChosen(idx);
    if (idx === cardIdx) q.score += 1;
    else q.hearts -= 1;
    showAnswerFeedback(idx === cardIdx, [`.quiz-opt[data-idx="${idx}"]`]);
    scheduleGameStep(() => {
      q.index += 1;
      q.answered = false;
      render();
    }, 1400);
  };
  const optionClass = (idx) => {
    if (chosen === null) return "";
    if (idx === cardIdx) return " correct";
    return idx === chosen ? " wrong" : "";
  };
  return (
    <Screen title={mod.judul + " · Kuis"}>
      <Mascot
        message={
          isAudio
            ? "Dengarkan suaranya, lalu pilih tulisan yang cocok ya! 🎧"
            : "Baca petunjuknya, lalu tebak jawabannya ya! 🕵️"
        }
      />
      <div className="quiz-card">
        <Rich
          as="div"
          className="hearts-row"
          aria-label={`Sisa ${q.hearts} dari 3 nyawa`}
          html={hearts(q.hearts)}
        />
        <div className="quiz-question">
          Soal {q.index + 1} dari {q.total}
        </div>
        {isAudio ? (
          <>
            <button
              className={`speaker-btn${speaking ? " speaking" : ""}`}
              id="btnSpeakQuiz"
              aria-label="Dengarkan pelafalan"
              onClick={say}
            >
              <GameIcon name="sound" />
            </button>
            {/* Mixed sources could hint at the answer, so the source shows only after answering. */}
            <div className="audio-source" id="quizAudioSource" hidden={chosen === null}>
              {chosen !== null && audioSourceLabel(kartu.arab)}
            </div>
          </>
        ) : (
          <Rich as="div" className="clue-box" html={kartu.ket} />
        )}
        <div className={`quiz-options ${isAudio ? "audio-options" : "text-options"}`} id="quizOptions">
          {options.map((i) => (
            <button key={i} className={`quiz-opt${optionClass(i)}`} data-idx={i} onClick={() => answer(i)}>
              <Rich html={learningLabel(mod.kartu[i])} />
            </button>
          ))}
        </div>
        <div className="quiz-feedback" id="quizFeedback"></div>
        <div style={{ marginTop: 10 }}>
          <Rich className="quiz-score" html={`⭐ ${q.score}/${q.total}`} />
        </div>
      </div>
    </Screen>
  );
}

// ---------------- Cocok Kartu ----------------
export function Match() {
  const mod = currentModule();
  const m = state.match;
  const longFaces = mod.kartu.some((card) => card.arab.length > 35 || card.latin.length > 60);
  if (m.matched.length === m.cards.length) {
    const maxMoves = m.total + 2;
    const starCount = m.moves <= maxMoves ? 3 : m.moves <= maxMoves + 3 ? 2 : 1;
    return (
      <Celebration
        mod={mod}
        kind="match"
        game={m}
        xp={m.total * 3 + starCount * 2}
        result={{ moves: m.moves, stars: starCount }}
      />
    );
  }
  const retry = () => {
    m.reviewMismatch = false;
    m.flipped = [];
    m.busy = false;
    render({ preserveSpeech: true });
    requestAnimationFrame(() =>
      document.querySelector(".match-card:not([disabled])")?.focus({ preventScroll: true }),
    );
  };
  return (
    <Screen title={mod.judul + " · Cocok Kartu"}>
      <Mascot message="Buka dua kartu, cari pasangannya! 🧩" />
      <div className="match-stats">
        <Rich className="pill" html={`🔁 Langkah: ${m.moves}`} />
        <Rich className="pill" html={`✅ ${m.matched.length / 2}/${m.total} pasang`} />
        {longFaces && <span className="pill">Potongan bacaan & topik</span>}
      </div>
      {m.reviewMismatch && (
        <div className="match-review">
          <p role="status">Belum cocok. Baca kedua kartu dulu, lalu coba pasangan lain.</p>
          <button className="btn btn-secondary" id="btnMatchRetry" onClick={retry}>
            <GameIcon name="repeat" /> Coba pasangan lain
          </button>
        </div>
      )}
      <div className={`match-grid${longFaces ? " long-faces" : ""}`} id="matchGrid">
        {m.cards.map((c, pos) => {
          const card = mod.kartu[c.idx];
          const isMatched = m.matched.includes(c.uid);
          const isFlipped = isMatched || m.flipped.some((f) => f.uid === c.uid);
          // A memory tile shows an explicit excerpt, not a clipped whole prayer.
          const excerpt =
            card.arab.length > 70 ? card.arab.split(/\s+/).slice(0, 5).join(" ") + " …" : card.arab;
          const label = isFlipped ? (c.type === "arab" ? excerpt : learningLabel(card)) : "❓";
          const face = isFlipped ? (c.type === "arab" ? "face-arab" : "face-latin") : "";
          return (
            <Rich
              key={c.uid}
              as="button"
              className={`match-card ${isFlipped ? "flipped" : ""} ${isMatched ? "matched" : ""} ${face}`}
              aria-label={isFlipped ? label.replace(/<[^>]+>/g, "") : "Buka kartu " + (pos + 1)}
              aria-pressed={isFlipped}
              data-pos={pos}
              disabled={isMatched || m.reviewMismatch}
              onClick={() => onMatchCardClick(pos)}
              html={label}
            />
          );
        })}
      </div>
    </Screen>
  );
}

// ---------------- Layar hasil ----------------
function celebrationText(kind, result, outOfHearts) {
  if (kind === "quiz" || kind === "tf")
    return outOfHearts
      ? `Jangan sedih, kamu tetap dapat skor ${result.score} dari ${result.total}. Yuk coba lagi! 💪`
      : `Skor kamu: ${result.score} dari ${result.total} (${Math.round((result.score / result.total) * 100)}%)`;
  if (kind === "match") return `Selesai dalam ${result.moves} langkah — ${stars(result.stars)}`;
  return result.right
    ? `Semua urutan kamu benar! ${stars(result.stars)}`
    : `Belum semua urutannya pas, yuk coba lagi! ${stars(result.stars)}`;
}

function Celebration({ mod, kind, game, xp, result }) {
  useGrantXP(game, xp);
  const outOfHearts = (kind === "quiz" || kind === "tf") && result.kehabisan;
  const [cheer] = useState(() => pick(MASKOT_KATA.selesaiJilid));
  const toShelf = () => {
    state.view = "category-home";
    render();
  };
  return (
    <Screen title={mod.judul}>
      <Mascot
        message={outOfHearts ? "Tidak apa-apa, semua orang pasti pernah salah. Ayo coba lagi! 🤗" : cheer}
      />
      <div className="celebrate">
        <div className="celebrate-card">
          {outOfHearts ? (
            <div className="big-star">
              <GameIcon name="heart" />
            </div>
          ) : (
            <SuccessScene />
          )}
          <h3>{outOfHearts ? "Nyawa Habis!" : CELEB_TITLE[kind] || "Selesai!"}</h3>
          <Rich as="p" html={celebrationText(kind, result, outOfHearts)} />
          <Rich as="div" className="xp-earned" html={`✨ Total XP kamu sekarang: ${getXP()}`} />
          {!outOfHearts && (
            <button className="btn btn-primary" id="btnNextAdventure" onClick={continueLearning}>
              Lanjut petualangan <GameIcon name="arrow" />
            </button>
          )}
          <button
            className={`btn ${outOfHearts ? "btn-primary" : "btn-secondary"}`}
            id="btnUlangi"
            onClick={() => (CELEB_START[kind] || startQuiz)(mod.id)}
          >
            <Rich html="Main Lagi 🔁" />
          </button>
          <button className="btn btn-secondary" id="btnGameLain" onClick={backToGames}>
            <Rich html="Main Game Lain 🎮" />
          </button>
          <button className="btn btn-secondary" id="btnKeRak" onClick={toShelf}>
            <Rich html="Kembali ke Rak 📚" />
          </button>
        </div>
      </div>
    </Screen>
  );
}

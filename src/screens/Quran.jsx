// Pembaca surah utuh. Teks, arti, dan audio dibundel, bukan diambil saat main.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { showAnswerFeedback } from "../app/feedback.js";
import { render } from "../app/store.js";
import { WorldIcon } from "../components/Icons.jsx";
import { Pager, Screen } from "../components/Layout.jsx";
import { APP_DATA } from "../data/lessons.js";
import { audioRecording, playLessonAudio, primeSpeech } from "../lib/audio.js";
import { arabSizeClass } from "../lib/cards.js";
import {
  goTo,
  openModule,
  pageItems,
  readerHidden,
  readerMeaningIndex,
  readerTranslation,
  readerTurn,
  setReader,
} from "../lib/learning.js";
import { getProgress, markCardSeen, state } from "../lib/state.js";
import { openEchoPanel } from "../voice/echo-panel.js";
import { voiceTargetClip } from "../voice/recorder.js";

export function QuranHome() {
  const modules = APP_DATA.quran.modules;
  return (
    <Screen title="Taman Qur’an">
      <div className="section-intro quran-intro">
        <span className="eyebrow">BISMILLAH, SATU AYAT HARI INI</span>
        <h1>Dekat dengan Al-Qur’an</h1>
        <p>{modules.length} surah lengkap. Dengarkan Al-Husary, baca, lalu ulangi bersama.</p>
      </div>
      <div className="surah-grid">
        {pageItems("surahs", modules).map((mod) => (
          <button key={mod.id} className="surah-book" onClick={() => openModule("quran", mod.id)}>
            <span className="surah-number">{mod.number}</span>
            <span className="surah-arab" lang="ar" dir="rtl">
              {mod.arabicName}
            </span>
            <span className="book-flower" aria-hidden="true">
              <WorldIcon name="leaf" />
            </span>
            <strong>{mod.judul}</strong>
            <small>
              {mod.kartu.length} ayat · {getProgress("quran", mod.id).seen.length} sudah ditandai
            </small>
            <span className="book-open">
              Buka surah <WorldIcon name="arrow" />
            </span>
          </button>
        ))}
      </div>
      <Pager id="surahs" count={modules.length} />
      <p className="quiet-note">Teks: Al Quran Cloud · Arti: Kemenag RI · Qari: Mahmoud Khalil Al-Husary</p>
    </Screen>
  );
}

function meaningPages(text, limit) {
  const parts = [""];
  for (const word of text.split(" ")) {
    const index = parts.length - 1;
    if (parts[index] && (parts[index] + " " + word).length > limit) parts.push(word);
    else parts[index] += (parts[index] ? " " : "") + word;
  }
  return parts;
}

function panelOverflows(panel) {
  if (!panel?.clientHeight) return false;
  // Layout offsets ignore hover/press transforms, so paging cannot refit pages.
  return [...panel.children].some(
    (child) =>
      !child.classList.contains("scrap-fx") &&
      child.offsetHeight > 0 &&
      (child.offsetTop < -1 || child.offsetTop + child.offsetHeight > panel.clientHeight + 1),
  );
}

// Paging and toggles redraw the same ayah; its recitation keeps playing.
let redrawing = false;
// The fitted meaning page size, kept while paging the same ayah on the same screen.
let fitted = { key: "", limit: 120 };

export function redrawReader(change) {
  if (change) setReader(change);
  redrawing = true;
  render({ preserveSpeech: true });
}

// Scrapbook layers drawn over the page: a cover that opens with stickers for a
// new surah, or a single sheet that turns away between ayahs.
function ScrapbookMotion({ turn, mod }) {
  if (turn === "open")
    return (
      <div className="scrap-fx scrap-cover" aria-hidden="true">
        <span className="scrap-tape tape-a"></span>
        <span className="scrap-tape tape-b"></span>
        <span className="scrap-cover-arab" lang="ar" dir="rtl">
          {mod.arabicName}
        </span>
        <strong>{mod.judul}</strong>
        <span className="scrap-sticker sticker-star">
          <WorldIcon name="star" />
        </span>
        <span className="scrap-sticker sticker-leaf">
          <WorldIcon name="leaf" />
        </span>
        <span className="scrap-sticker sticker-heart">
          <WorldIcon name="heart" />
        </span>
      </div>
    );
  if (turn === "next" || turn === "prev")
    return <div className="scrap-fx scrap-sheet" aria-hidden="true"></div>;
  return null;
}

export function QuranReader() {
  const mod = APP_DATA.quran.modules.find((m) => m.id === state.jilidId);
  const index = state.cardIndex;
  const card = mod.kartu[index];
  const seen = getProgress("quran", mod.id).seen.includes(index);
  const reference = `${mod.number}:${index + 1}`;
  const recording = audioRecording(card.arab);
  const canEcho = Boolean(voiceTargetClip(card.arab, reference));
  const compact = window.innerHeight < 600;
  const showMeaning = compact && readerTranslation;
  const page = useRef(null);

  // Page motion and recitation start once per navigation, never for paging redraws.
  const [autoplay] = useState(() => {
    const fresh = !redrawing;
    redrawing = false;
    return fresh;
  });
  const [turn] = useState(() => {
    const value = autoplay ? readerTurn : "";
    setReader({ turn: "" });
    return value;
  });
  const key = `${state.jilidId}:${index}:${window.innerWidth}x${window.innerHeight}`;
  if (fitted.key !== key) fitted = { key, limit: 120 };
  const [limit, setLimit] = useState(fitted.limit);
  const [fitting, setFitting] = useState(showMeaning);

  const meanings = meaningPages(card.ket, limit);
  const meaningIndex = Math.min(readerMeaningIndex, meanings.length - 1);
  const longest = meanings.reduce((a, b) => (b.length > a.length ? b : a));

  useEffect(() => {
    if (autoplay) playLessonAudio(card.arab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Long translations get their own readable pages on short screens, not tiny
  // text or hidden overflow: shrink pages until the longest one fits.
  useLayoutEffect(() => {
    if (!fitting) return;
    document.documentElement.classList.add("game-session");
    if (limit > 20 && panelOverflows(page.current)) setLimit(limit - 20);
    else {
      fitted.limit = limit;
      setFitting(false);
    }
  }, [fitting, limit]);

  const goAyah = (step) => {
    state.cardIndex += step;
    setReader({ meaningIndex: 0, turn: step > 0 ? "next" : "prev" });
    render();
  };
  const memorized = () => {
    markCardSeen("quran", mod.id, index);
    if (index + 1 < mod.kartu.length) goAyah(1);
    else {
      goTo("quran");
      showAnswerFeedback(true, [], "Masyaallah! Satu surah sudah kamu tandai.");
    }
  };
  const turnMeaning = (step) =>
    redrawReader({ meaningIndex: Math.max(0, Math.min(meanings.length - 1, meaningIndex + step)) });

  let body;
  if (showMeaning)
    body = (
      <>
        <p className="reader-meaning">{fitting ? longest : meanings[meaningIndex]}</p>
        <div className="meaning-pager">
          <button
            className="mini-action"
            id="meaningPrev"
            disabled={meaningIndex === 0}
            aria-label="Arti sebelumnya"
            onClick={() => turnMeaning(-1)}
          >
            <WorldIcon name="left" />
          </button>
          <span>
            Arti {meaningIndex + 1}/{meanings.length}
          </span>
          <button
            className="mini-action"
            id="meaningNext"
            disabled={meaningIndex + 1 === meanings.length}
            aria-label="Arti berikutnya"
            onClick={() => turnMeaning(1)}
          >
            <WorldIcon name="arrow" />
          </button>
        </div>
      </>
    );
  else if (readerHidden)
    body = (
      <div className="memory-prompt">
        <WorldIcon name="sound" />
        <h2>Dengarkan, lalu ulangi</h2>
        <p>Sentuh “Lihat ayat” kapan pun kamu perlu.</p>
      </div>
    );
  else
    body = (
      <>
        <div className={`reader-arab ${arabSizeClass(card.arab)}`} lang="ar" dir="rtl">
          {card.arab}
        </div>
        {!compact && <p className="reader-meaning">{card.ket}</p>}
      </>
    );

  return (
    <Screen title={mod.judul}>
      <div className="reader-heading">
        <span className="eyebrow">SATU AYAT, SATU LANGKAH</span>
        <span>
          Ayat <b>{index + 1}</b> / {mod.kartu.length}
        </span>
        {compact && (
          <button
            className="mini-action"
            id="toggleMeaning"
            aria-pressed={readerTranslation}
            onClick={() => redrawReader({ translation: !readerTranslation })}
          >
            <WorldIcon name="book" />
            {showMeaning ? "Ayat" : "Arti"}
          </button>
        )}
        <button
          className="mini-action"
          id="toggleMemorize"
          onClick={() => redrawReader({ hidden: !readerHidden, translation: false })}
        >
          <WorldIcon name={readerHidden ? "book" : "leaf"} />
          {readerHidden ? "Lihat ayat" : "Coba hafalan"}
        </button>
      </div>
      <section
        ref={page}
        className={`quran-page scrapbook-page ${turn ? "turn-" + turn : ""} ${compact ? "reader-compact" : ""} ${readerHidden ? "memorizing" : ""}`}
        aria-label={`Ayat ${card.ayah}`}
      >
        <ScrapbookMotion turn={turn} mod={mod} />
        <span className="ayah-ornament">{card.ayah}</span>
        {body}
        <div className="reader-voice-row">
          <button
            className="reader-listen"
            id="btnSpeak"
            onClick={() => {
              primeSpeech();
              playLessonAudio(card.arab);
            }}
          >
            <WorldIcon name="sound" /> Dengarkan ayat
          </button>
          {canEcho && (
            <button
              className="reader-listen reader-echo"
              id="btnEcho"
              onClick={() => openEchoPanel({ text: card.arab, reference, key: `quran:${mod.id}:${index}` })}
            >
              <WorldIcon name="mic" /> Tirukan
            </button>
          )}
        </div>
        <p className="reader-source">
          Al-Husary · Rekaman manusia{recording?.prefixedBasmala ? " · Diawali basmalah" : ""}
        </p>
      </section>
      <div className="reader-controls">
        <button
          className="btn btn-secondary"
          id="readerPrev"
          disabled={index === 0}
          onClick={() => goAyah(-1)}
        >
          <WorldIcon name="left" /> <span>Sebelumnya</span>
        </button>
        <button className="btn btn-primary" id="readerKnown" onClick={memorized}>
          <WorldIcon name={seen ? "check" : "star"} /> {seen ? "Sudah ditandai" : "Aku hafal"}
        </button>
        <button
          className="btn btn-secondary"
          id="readerNext"
          disabled={index + 1 === mod.kartu.length}
          onClick={() => goAyah(1)}
        >
          <span>Berikutnya</span> <WorldIcon name="arrow" />
        </button>
      </div>
      <p className="quiet-note">
        Hafalan dan makhraj tetap didampingi orang tua atau guru. Mendengar saja tidak menambah progres.
      </p>
    </Screen>
  );
}

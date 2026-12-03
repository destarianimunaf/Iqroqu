import { goBack, route, turnPage } from "../app/actions.js";
import { IMG_MASCOT, IMG_RUNNERS } from "../data/images.js";
import { RACE_FRIENDS } from "../data/race.js";
import { pages, pageSize } from "../lib/learning.js";
import { getStreak, getXP } from "../lib/state.js";
import AnswerFeedback from "./AnswerFeedback.jsx";
import AudioNote from "./AudioNote.jsx";
import { GameIcon, Rich, WorldIcon } from "./Icons.jsx";

// Every screen: player header, the screen itself, notes, and the destalabs footer.
// `title` adds the "Kembali" bar; the lesson places its own audio note.
export function Screen({ title, inlineAudioNote = false, children }) {
  return (
    <>
      <AdventureHeader />
      <main className="screen-stage" id="screenStage">
        {title !== undefined && <Topbar title={title} />}
        {children}
      </main>
      {!inlineAudioNote && <AudioNote />}
      <AnswerFeedback />
      <footer className="footer-note">
        Dibuat oleh <strong>destalabs</strong>
      </footer>
    </>
  );
}

export function AdventureHeader() {
  const xp = getXP();
  const streak = getStreak();
  return (
    <header className="adventure-header">
      <button
        className="game-logo"
        onClick={() => route("dashboard")}
        aria-label="IqroQu, kembali ke dunia bermain"
      >
        <span className="logo-book">
          <WorldIcon name="book" />
        </span>
        <span>
          iqro<span>qu</span>
          <small>DUNIA KECIL, ILMU BESAR</small>
        </span>
      </button>
      <div className="player-stats">
        <span className="player-level">Level {Math.floor(xp / 100) + 1}</span>
        <div className="player-stat flame" aria-label={`${streak} hari belajar berturut-turut`}>
          <WorldIcon name="sun" /> <strong>{streak}</strong>
          <small>hari</small>
        </div>
        <div className="player-stat" aria-label={`${xp} XP`}>
          <WorldIcon name="star" /> <strong>{xp}</strong>
          <small>XP</small>
        </div>
        <button className="parent-control" onClick={() => route("parent")} aria-label="Ruang orang tua">
          <WorldIcon name="settings" />
        </button>
      </div>
    </header>
  );
}

export function Topbar({ title }) {
  return (
    <div className="topbar">
      <div className="brand">
        <button className="back-btn" id="btnBack" onClick={goBack}>
          <WorldIcon name="left" /> Kembali
        </button>
      </div>
      <Rich as="div" className="brand-title" style={{ fontSize: 17 }} html={title} />
    </div>
  );
}

export function Mascot({ message }) {
  return (
    <div className="mascot-wrap">
      <div className="mascot-illust">
        <img src={IMG_MASCOT} alt="Raqi, maskot IqroQu" draggable="false" />
      </div>
      <Rich as="div" className="speech-bubble" html={message} />
    </div>
  );
}

export function SuccessScene() {
  return (
    <div className="success-scene" aria-hidden="true">
      <span className="success-star star-left">
        <GameIcon name="star" />
      </span>
      <img className="success-raqi" src={IMG_MASCOT} alt="" draggable="false" />
      <span className="success-star star-right">
        <GameIcon name="star" />
      </span>
      <span className="success-star star-top">
        <GameIcon name="trophy" />
      </span>
      <span className="success-ripple"></span>
    </div>
  );
}

export function RunnerSprite({ index, className = "" }) {
  const friend = RACE_FRIENDS[index];
  return (
    <span
      className={`runner-sprite ${className}`}
      style={{ "--kid-x": `${friend.x}%`, backgroundImage: `url('${IMG_RUNNERS}')` }}
      aria-hidden="true"
    />
  );
}

// Page buttons for lists that are cut with pageItems(key, ...).
export function Pager({ id, count, size = pageSize() }) {
  const total = Math.max(1, Math.ceil(count / size));
  const page = Math.max(0, Math.min(pages[id] || 0, total - 1));
  return (
    <div className="page-controls" aria-label="Halaman pilihan">
      <button
        className="round-control"
        onClick={() => turnPage(id, -1)}
        disabled={page === 0}
        aria-label="Halaman sebelumnya"
      >
        <WorldIcon name="left" />
      </button>
      <span>
        Halaman <b>{page + 1}</b> / {total}
      </span>
      <button
        className="round-control"
        onClick={() => turnPage(id, 1)}
        disabled={page + 1 >= total}
        aria-label="Halaman berikutnya"
      >
        <WorldIcon name="arrow" />
      </button>
    </div>
  );
}

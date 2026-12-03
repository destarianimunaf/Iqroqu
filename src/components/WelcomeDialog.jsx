import { useEffect, useRef, useSyncExternalStore } from "react";
import { ACTIVITY_TYPES } from "../data/adventures.js";
import { IMG_MASCOT } from "../data/images.js";
import { primeSpeech } from "../lib/audio.js";
import { subscribeWelcome, welcomeClosed, welcomeOpen } from "../lib/intro.js";
import { GameIcon, WorldIcon } from "./Icons.jsx";

// The opening motion with Raqi. It can be skipped and replayed from the dashboard.
export default function WelcomeDialog() {
  const open = useSyncExternalStore(subscribeWelcome, welcomeOpen);
  const dialog = useRef(null);
  const start = useRef(null);

  useEffect(() => {
    const node = dialog.current;
    if (!open || typeof node?.showModal !== "function" || node.open) return;
    document.body.classList.add("intro-open");
    node.showModal();
    start.current?.focus({ preventScroll: true });
  }, [open]);

  const close = () => {
    primeSpeech();
    dialog.current.close();
  };
  const closed = () => {
    document.body.classList.remove("intro-open");
    welcomeClosed();
  };

  return (
    <dialog
      ref={dialog}
      className="welcome-dialog"
      id="welcomeDialog"
      aria-labelledby="welcomeTitle"
      aria-describedby="welcomeDescription"
      onClose={closed}
    >
      {open && (
        <>
          <button className="intro-skip" id="skipIntro" onClick={close}>
            Lewati <GameIcon name="arrow" />
          </button>
          <div className="intro-scene" aria-hidden="true">
            <div className="intro-sun"></div>
            <span className="intro-spark spark-one">
              <GameIcon name="star" />
            </span>
            <span className="intro-spark spark-two">
              <GameIcon name="star" />
            </span>
            <div className="intro-orbit orbit-book">
              <WorldIcon name="book" />
            </div>
            <div className="intro-orbit orbit-arab">
              <WorldIcon name="trail" />
            </div>
            <div className="intro-orbit orbit-pray">
              <WorldIcon name="star" />
            </div>
            <img className="intro-raqi" src={IMG_MASCOT} alt="" />
            <span className="intro-raqi-name">Hai, aku Raqi!</span>
          </div>
          <div className="intro-copy">
            <div className="intro-logo">
              iqro<span>qu</span>
              <span className="intro-logo-star" aria-hidden="true">
                <GameIcon name="star" />
              </span>
            </div>
            <span className="intro-eyebrow">PETUALANGAN KECIL, ILMU BESAR</span>
            <h1 id="welcomeTitle">
              Mengaji jadi
              <br />
              <em>petualangan!</em>
            </h1>
            <p id="welcomeDescription">
              Jelajahi dunia penuh warna bersama Raqi.
              <br />
              Belajar, main, lalu kumpulkan bintangmu!
            </p>
            <div className="intro-features">
              <span>
                <WorldIcon name="trail" /> Jejak & topik
              </span>
              <span>
                <WorldIcon name="game" /> {ACTIVITY_TYPES.length} cara main
              </span>
              <span>
                <WorldIcon name="book" /> Taman Qur’an
              </span>
            </div>
            <button className="hero-cta intro-start" id="startIntro" ref={start} onClick={close}>
              <GameIcon name="play" /> Ayo, main bareng!
            </button>
            <small className="intro-footnote">Progres tiap anak tersimpan</small>
          </div>
        </>
      )}
    </dialog>
  );
}

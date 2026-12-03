// The listen → record → result steps of Tirukan, inside a panel or Gema Raqi.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { IMG_MASCOT } from "../data/images.js";
import { createEchoSession } from "../voice/echo-session.js";
import { VOICE_FEEDBACK, voiceLengthTip } from "../voice/echo-game.js";
import { WorldIcon } from "./Icons.jsx";

function VoiceStars({ count }) {
  return (
    <span className="echo-stars" aria-label={`${count} dari 3 bintang`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < count ? "on" : ""}>
          <WorldIcon name="star" />
        </span>
      ))}
    </span>
  );
}

// Ayah words the recognizer heard are green; missed words are marked to retry.
function RecitationWords({ words }) {
  const missed = words.filter((word) => !word.ok).length;
  return (
    <>
      <p className="echo-words" lang="ar" dir="rtl">
        {words.map((word, i) => (
          <span key={i}>
            {i > 0 && " "}
            <span className={word.ok ? "is-heard" : "is-missed"}>{word.text}</span>
          </span>
        ))}
      </p>
      <p>
        {missed
          ? `${missed} kata yang berwarna jingga belum terdengar jelas.`
          : "Semua kata terdengar jelas."}
      </p>
    </>
  );
}

// target: { text, reference?, key, onResult?, onNext?, nextLabel?, onClose? }.
// The parent remounts this (via key) for a new target.
export default function EchoStage({ target, autoFocus = false }) {
  const stage = useRef(null);
  const hadFocus = useRef(autoFocus);
  const [session, setSession] = useState(null);
  const [view, setView] = useState({ step: null, data: null });

  useEffect(() => {
    const next = createEchoSession(target, {
      onStep(step, data) {
        // A redraw removes the focused button, so keep keyboard focus in the stage.
        hadFocus.current = Boolean(stage.current?.contains(document.activeElement));
        setView({ step, data });
      },
      onLevel(level) {
        stage.current?.closest(".echo-card")?.style.setProperty("--voice-level", level.toFixed(2));
      },
    });
    setSession(next);
    setView({ step: next.firstStep, data: null });
    return () => next.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!hadFocus.current || !view.step) return;
    hadFocus.current = false;
    (stage.current.querySelector("button") || stage.current).focus({ preventScroll: true });
  }, [view]);

  const { step, data } = view;
  let body = null;
  if (step === "consent")
    body = (
      <>
        <p className="echo-consent">
          Raqi akan mendengar suaramu lewat mikrofon. Suaramu dinilai di HP ini saja, tidak dikirim dan tidak
          disimpan. Minta izin ayah atau bunda dulu, ya.
        </p>
        <div className="echo-actions">
          <button className="btn btn-primary" onClick={session.allow}>
            <WorldIcon name="check" /> Boleh, ayo!
          </button>
          <button className="btn btn-secondary" onClick={() => target.onClose?.()}>
            Nanti saja
          </button>
        </div>
      </>
    );
  else if (step === "start")
    body = (
      <>
        <button className="echo-mic" aria-label="Mulai: dengar lalu tirukan" onClick={session.go}>
          <WorldIcon name="mic" />
        </button>
        <strong className="echo-line">Sentuh, dengar Raqi, lalu tirukan</strong>
        <div className="echo-actions">
          <button className="mini-action" onClick={session.listen}>
            <WorldIcon name="sound" /> Dengar contoh
          </button>
        </div>
      </>
    );
  else if (step === "listen")
    body = (
      <>
        <span className="echo-mic is-listening" aria-hidden="true">
          <WorldIcon name="sound" />
        </span>
        <strong className="echo-line">Dengarkan Raqi dulu…</strong>
      </>
    );
  else if (step === "record")
    body = (
      <>
        <span className="echo-mic is-recording" aria-hidden="true">
          <WorldIcon name="mic" />
        </span>
        <strong className="echo-line">Giliranmu! Baca sekarang</strong>
        <span className="echo-timer" style={{ "--echo-seconds": data + "s" }}></span>
        <div className="echo-actions">
          <button className="btn btn-primary" onClick={session.stop}>
            <WorldIcon name="check" /> Selesai
          </button>
        </div>
      </>
    );
  else if (step === "think")
    body = (
      <>
        <span className="echo-mic is-thinking" aria-hidden="true">
          <WorldIcon name="search" />
        </span>
        <strong className="echo-line">Raqi sedang mendengarkan…</strong>
        {data && (
          <small className="echo-note">
            Pertama kali, Raqi mengunduh pendengar ayat (~40 MB). Berikutnya langsung.
          </small>
        )}
      </>
    );
  else if (step === "result") {
    const feedback = VOICE_FEEDBACK[data.level];
    const lengthTip = voiceLengthTip(data);
    body = (
      <>
        <div className={`echo-result result-${data.level}`}>
          <img src={IMG_MASCOT} alt="" draggable="false" />
          <VoiceStars count={feedback.stars} />
          <strong>{feedback.title}</strong>
          {data.words ? (
            <RecitationWords words={data.words} />
          ) : (
            <p>
              {feedback.tip}
              {lengthTip && (
                <>
                  <br />
                  {lengthTip}
                </>
              )}
            </p>
          )}
        </div>
        <div className="echo-actions">
          {data.level !== "diam" && (
            <button className="mini-action" onClick={session.playMine}>
              <WorldIcon name="play" /> Suaraku
            </button>
          )}
          <button className="mini-action" onClick={session.listen}>
            <WorldIcon name="sound" /> Contoh
          </button>
          <button className="mini-action" onClick={session.go}>
            <WorldIcon name="repeat" /> Coba lagi
          </button>
          {target.onNext && (
            <button className="btn btn-primary" onClick={target.onNext}>
              {target.nextLabel || "Lanjut"} <WorldIcon name="arrow" />
            </button>
          )}
        </div>
        <small className="echo-note">
          Perkiraan latihan, bukan penilaian tajwid. Makhraj tetap dicek guru.
        </small>
      </>
    );
  } else if (step === "error")
    body = (
      <>
        <span className="echo-mic is-error" aria-hidden="true">
          <WorldIcon name="mic" />
        </span>
        <p className="echo-line">{data}</p>
        <div className="echo-actions">
          <button className="mini-action" onClick={session.go}>
            <WorldIcon name="repeat" /> Coba lagi
          </button>
        </div>
      </>
    );
  return (
    <div className="echo-stage" ref={stage} tabIndex={-1} data-step={step || undefined} aria-live="polite">
      {body}
    </div>
  );
}

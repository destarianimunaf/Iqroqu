import { useLayoutEffect, useRef, useState } from "react";
import { getRenderCount } from "../app/store.js";
import { IMG_MASCOT } from "../data/images.js";
import { useFeedback } from "../hooks/useStore.js";
import { freeFeedbackTop } from "../lib/layout.js";
import { GameIcon } from "./Icons.jsx";

// The answer card sits in the empty band nearest the middle, never over buttons.
export default function AnswerFeedback() {
  const feedback = useFeedback();
  const scene = useRef(null);
  const [top, setTop] = useState(null);
  const current = feedback && feedback.screen === getRenderCount() ? feedback : null;
  const visible = Boolean(current?.visible);

  useLayoutEffect(() => {
    if (!current) return;
    const marked = current.targets.flatMap((selector) => [...document.querySelectorAll(selector)]);
    const className = current.correct ? "answer-correct" : "answer-wrong";
    marked.forEach((target) => target.classList.add(className));
    return () => marked.forEach((target) => target.classList.remove(className));
  }, [current]);

  useLayoutEffect(() => {
    if (visible) setTop(freeFeedbackTop(scene.current.offsetHeight));
  }, [visible, current?.id]);

  return (
    <div
      ref={scene}
      className={`answer-feedback${visible && top !== null ? " is-placed" : ""}`}
      id="answerFeedback"
      role="status"
      aria-live="polite"
      hidden={!visible}
      data-result={current ? (current.correct ? "correct" : "wrong") : undefined}
      style={{ "--feedback-top": `${Math.round(top || 0)}px` }}
    >
      {current && (
        <>
          <img src={IMG_MASCOT} alt="" draggable="false" />
          <GameIcon name={current.correct ? "star" : "heart"} />
          <strong>
            {current.message || (current.correct ? "Hebat! Jawabanmu benar!" : "Belum tepat, coba lagi yuk!")}
          </strong>
        </>
      )}
    </div>
  );
}

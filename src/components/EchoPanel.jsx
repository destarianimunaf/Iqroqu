// The Tirukan sheet opened from a lesson card or an ayah.
import { useSyncExternalStore } from "react";
import { closeEchoPanel, echoPanelTarget, subscribeEchoPanel } from "../voice/echo-panel.js";
import EchoStage from "./EchoStage.jsx";
import { WorldIcon } from "./Icons.jsx";

function trapFocus(event) {
  if (event.key === "Escape") return closeEchoPanel();
  if (event.key !== "Tab") return;
  const controls = [...event.currentTarget.querySelectorAll("button:not([disabled])")];
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

export default function EchoPanel() {
  const target = useSyncExternalStore(subscribeEchoPanel, echoPanelTarget);
  if (!target) return null;
  return (
    <div
      className="echo-sheet"
      id="echoSheet"
      role="dialog"
      aria-modal="true"
      aria-label="Tirukan Raqi"
      onKeyDown={trapFocus}
      onClick={(event) => event.target === event.currentTarget && closeEchoPanel()}
    >
      <div className="echo-card scrap-paper">
        <button className="round-control echo-close" aria-label="Tutup" onClick={closeEchoPanel}>
          <WorldIcon name="close" />
        </button>
        <span className="eyebrow">TIRUKAN RAQI</span>
        <div className={`echo-target ${target.text.length > 40 ? "is-long" : ""}`} lang="ar" dir="rtl">
          {target.text}
        </div>
        {target.latin && <p className="echo-latin">{target.latin}</p>}
        <EchoStage
          key={target.id}
          target={{ ...target, onClose: closeEchoPanel, onNext: target.onNext || closeEchoPanel }}
          autoFocus
        />
      </div>
    </div>
  );
}

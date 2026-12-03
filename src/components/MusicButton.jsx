import { useState } from "react";
import { musicOn, toggleMusic } from "../lib/audio.js";
import { GameIcon } from "./Icons.jsx";

export default function MusicButton() {
  const [, setOn] = useState(musicOn);
  return (
    <button
      className={`music-btn${musicOn ? "" : " muted"}`}
      id="musicBtn"
      aria-pressed={musicOn}
      aria-label={musicOn ? "Matikan musik" : "Nyalakan musik"}
      onClick={() => setOn(toggleMusic())}
    >
      <GameIcon name={musicOn ? "sound" : "muted"} />
    </button>
  );
}

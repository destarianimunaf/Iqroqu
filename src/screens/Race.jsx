// A small, local running game. One 10 Hz clock (src/games/race.js) moves the runners;
// CSS handles the two-frame sprites. No canvas, video, physics library or network.
import { useEffect } from "react";
import { render } from "../app/store.js";
import { WorldIcon } from "../components/Icons.jsx";
import { RunnerSprite, Screen } from "../components/Layout.jsx";
import { IMG_MASCOT } from "../data/images.js";
import { RACE_FRIENDS, RACE_GATES } from "../data/race.js";
import {
  beginRace,
  createRace,
  jumpRace,
  pauseRace,
  resumeRace,
  startRaceLoop,
  stopRaceLoop,
} from "../games/race.js";
import { speak } from "../lib/audio.js";
import { state } from "../lib/state.js";

const trackLeft = (distance) => `${8 + distance * 0.82}%`;

function RaceCoach({ children }) {
  return (
    <aside className="race-coach">
      <img src={IMG_MASCOT} alt="Raqi" />
      <p>{children}</p>
    </aside>
  );
}

function RaceReady({ race }) {
  const choose = (index) => {
    race.character = index;
    render();
  };
  return (
    <Screen title="Lari Bintang">
      <section className="race-ready">
        <div className="race-heading">
          <span className="eyebrow">SAHABAT BARU, PETUALANGAN BARU</span>
          <h1>Siapa teman larimu?</h1>
          <p>Lompat pagar, kumpulkan 4 huruf, dan berlomba ke garis akhir!</p>
        </div>
        <div className="runner-choices" aria-label="Pilih teman lari">
          {RACE_FRIENDS.map((friend, index) => (
            <button
              key={friend.name}
              className={`runner-choice ${race.character === index ? "selected" : ""}`}
              style={{ "--friend-color": friend.color }}
              aria-pressed={race.character === index}
              onClick={() => choose(index)}
            >
              <RunnerSprite index={index} />
              <strong>{friend.name}</strong>
              <small>{race.character === index ? "Teman larimu!" : "Pilih aku"}</small>
            </button>
          ))}
        </div>
        <div className="race-ready-footer">
          <RaceCoach>
            Aku Raqi, tetap temanmu!
            <br />
            Ayo kenalan dengan teman-teman baru.
          </RaceCoach>
          <div>
            <button className="btn btn-primary" id="raceStart" onClick={beginRace}>
              Ayo, lari! <WorldIcon name="flag" />
            </button>
            <small>Berlomba dengan dua teman virtual · tanpa iklan</small>
          </div>
        </div>
      </section>
    </Screen>
  );
}

function RaceResult({ race }) {
  const name = RACE_FRIENDS[race.character].name;
  const chooseAgain = () => {
    state.race = createRace(race.character, race.returnTo);
    render();
  };
  return (
    <Screen title="Sampai di garis akhir!">
      <section className="race-result">
        <div className="race-result-art">
          <RunnerSprite index={race.character} />
          <WorldIcon name="flag" />
        </div>
        <span className="eyebrow">KAMU DAN {name.toUpperCase()} HEBAT!</span>
        <h1>Sampai! Posisi {race.place}</h1>
        <p>
          {race.stars} dari 4 huruf terkumpul{race.earnedXP ? ` · +${race.earnedXP} XP` : ". Ayo coba lagi!"}
        </p>
        <div className="race-letter-collection" aria-label="Dengarkan lagi hurufnya">
          {race.gates.map((gate, index) => (
            <button
              key={index}
              className={`race-letter ${gate.collected ? "collected" : ""}`}
              aria-label={`Dengarkan ${gate.card.latin}`}
              onClick={() => speak(gate.card.arab)}
            >
              <strong dir="rtl">{gate.card.arab}</strong>
              <small>
                {gate.card.latin} <WorldIcon name="sound" />
              </small>
            </button>
          ))}
        </div>
        <p className="quiet-note">Tap huruf untuk dengar lagi. Main ini tidak membuka tahap belajar.</p>
        <div className="race-result-actions">
          <button className="btn btn-primary" id="raceAgain" onClick={beginRace}>
            Lari lagi <WorldIcon name="flag" />
          </button>
          <button className="btn" id="raceChoose" onClick={chooseAgain}>
            Ganti teman
          </button>
        </div>
        <RaceCoach>
          Lompat, belajar, dan coba lagi.
          <br />
          Aku bangga kamu terus mencoba!
        </RaceCoach>
      </section>
    </Screen>
  );
}

function raceCue(race, close) {
  if (race.cueUntil > race.elapsed) return race.cue;
  return close ? "Pagar dekat! Lompat sekarang!" : "Tap Lompat saat mendekati pagar.";
}

function RaceTrack({ race }) {
  // Each clock tick calls refresh(), so this redraws positions without remounting.
  useEffect(() => {
    if (race.phase === "running") startRaceLoop();
    return stopRaceLoop;
  }, [race]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === "Space" && !event.repeat && race.phase === "running") {
        // Keep native keyboard activation on buttons such as Back and Pause.
        if (event.target?.closest?.("button,a,input,select")) return;
        event.preventDefault();
        jumpRace();
      } else if (event.key === "Escape") pauseRace();
    };
    const onHidden = () => document.hidden && pauseRace();
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [race]);

  const player = race.racers[0];
  const next = race.gates.find((gate) => gate.collected === null);
  const close = Boolean(next && next.at - player.distance < 3);
  const tapTrack = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    jumpRace();
  };
  return (
    <Screen title="Lari Bintang">
      <section
        className={`race-play ${race.phase === "paused" ? "is-paused" : ""}`}
        aria-label="Lomba lari tiga teman"
      >
        <div className="race-scoreboard">
          <span>
            <WorldIcon name="star" /> Huruf{" "}
            <b id="raceStars">
              {race.stars} / {RACE_GATES.length}
            </b>
          </span>
          <progress
            id="raceDistance"
            max="100"
            value={player.distance}
            aria-label="Jarak menuju garis akhir"
          ></progress>
          <button className="mini-action" id="racePause" onClick={pauseRace}>
            <WorldIcon name="pause" /> Jeda
          </button>
        </div>
        <div className="race-scene" id="raceTrack" onPointerDown={tapTrack}>
          <div className="race-scenery" aria-hidden="true"></div>
          <span className="race-finish" aria-hidden="true">
            <b>FINIS</b>
          </span>
          <div className="race-lanes">
            {race.racers.map((runner, index) => {
              const jumping =
                index === 0
                  ? race.jumpUntil > race.elapsed
                  : race.gates.some((gate) => runner.distance > gate.at - 3 && runner.distance < gate.at + 1);
              return (
                <div key={runner.friend} className={`race-lane ${index === 0 ? "your-lane" : ""}`}>
                  <span className="race-lane-label">
                    {RACE_FRIENDS[runner.friend].name}
                    {index === 0 ? " · kamu" : ""}
                  </span>
                  {index === 0 &&
                    race.gates.map((gate, i) => (
                      <span
                        key={i}
                        className={`race-gate ${gate.collected === true ? "is-collected" : gate.collected === false ? "is-passed" : ""}`}
                        style={{ left: trackLeft(gate.at) }}
                        aria-hidden="true"
                      >
                        <span dir="rtl">{gate.card.arab}</span>
                        <i></i>
                      </span>
                    ))}
                  <div
                    className={`race-runner${jumping ? " is-jumping" : ""}`}
                    id={"raceRunner" + index}
                    style={{ "--distance": trackLeft(runner.distance) }}
                  >
                    <span className="runner-body">
                      <RunnerSprite index={runner.friend} />
                    </span>
                    <span className="runner-shadow"></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="race-controls">
          <div className="race-help">
            <img src={IMG_MASCOT} alt="Raqi" />
            <div>
              <strong id="raceCue" role="status" aria-live="polite">
                {raceCue(race, close)}
              </strong>
              <small>Tap lintasan / tombol · Spasi di keyboard</small>
            </div>
          </div>
          <button className={`btn btn-primary${close ? " jump-now" : ""}`} id="raceJump" onClick={jumpRace}>
            <WorldIcon name="up" /> Lompat
          </button>
        </div>
        {race.phase === "paused" && (
          <div className="race-pause-overlay">
            <span>
              <WorldIcon name="leaf" />
            </span>
            <h2>Istirahat sebentar</h2>
            <p>Lintasannya menunggu kamu.</p>
            <button className="btn btn-primary" id="raceResume" onClick={resumeRace}>
              Lanjut lari <WorldIcon name="play" />
            </button>
          </div>
        )}
      </section>
    </Screen>
  );
}

export default function Race() {
  const race = state.race;
  if (race.phase === "ready") return <RaceReady race={race} />;
  if (race.phase === "finished") return <RaceResult race={race} />;
  return <RaceTrack race={race} />;
}

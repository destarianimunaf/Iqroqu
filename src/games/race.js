import { refresh, render } from "../app/store.js";
import { APP_DATA } from "../data/lessons.js";
import { RACE_FRIENDS, RACE_GATES, RACE_JUMP_MS, RACE_SPEED } from "../data/race.js";
import { primeSpeech, speak } from "../lib/audio.js";
import { setPendingActivity, rewardChallenge } from "../lib/learning.js";
import { state } from "../lib/state.js";

// A small, local running game. One 10 Hz clock updates only positions/text;
// CSS handles the two-frame sprites. No canvas, video, physics library or network.
export let raceClock = null;

export function createRace(character = 0, returnTo = "main") {
  return {
    character,
    returnTo,
    phase: "ready",
    elapsed: 0,
    jumpUntil: 0,
    slowUntil: 0,
    stars: 0,
    place: null,
    earnedXP: 0,
    cueUntil: 0,
    cue: "",
    racers: [
      character,
      ...RACE_FRIENDS.map((_, i) => i).filter((i) => i !== character),
    ].map((friend) => ({ friend, distance: 0, finishAt: null })),
    gates: RACE_GATES.map((at, index) => ({
      at,
      card: APP_DATA.iqro.modules[0].kartu[index],
      collected: null,
    })),
  };
}

export function openRace() {
  setPendingActivity(null);
  state.race = createRace(0, state.view === "race" ? "main" : state.view);
  state.view = "race";
  render();
}

export function beginRace() {
  const previous = state.race;
  state.race = createRace(previous.character, previous.returnTo);
  state.race.phase = "running";
  render();
  // Reuse the existing player, unlocked in this starting tap (including iOS).
  primeSpeech();
}

export function stopRaceLoop() {
  if (raceClock !== null) clearInterval(raceClock);
  raceClock = null;
}

export function jumpRace() {
  const race = state.race;
  if (
    state.view !== "race" ||
    race?.phase !== "running" ||
    race.jumpUntil > race.elapsed
  )
    return false;
  race.jumpUntil = race.elapsed + RACE_JUMP_MS;
  return true;
}

// Explicit clock input makes collision, ranking and reward rules testable without
// depending on real timers. Background tabs never fast-forward the race.
export function advanceRace(milliseconds) {
  const race = state.race;
  if (state.view !== "race" || race?.phase !== "running") return [];
  const dt = Math.min(200, Math.max(0, milliseconds));
  race.elapsed += dt;
  const events = [];
  race.racers.forEach((runner, index) => {
    if (runner.finishAt !== null) return;
    const speed =
      index === 0
        ? RACE_SPEED * (race.slowUntil > race.elapsed ? 0.25 : 1)
        : RACE_SPEED * (index === 1 ? 0.96 : 0.98);
    runner.distance = Math.min(100, runner.distance + dt * speed);
    if (runner.distance >= 100) runner.finishAt = race.elapsed;
  });
  const player = race.racers[0];
  race.gates.forEach((gate) => {
    if (gate.collected !== null || player.distance < gate.at) return;
    gate.collected = race.jumpUntil > race.elapsed;
    if (gate.collected) race.stars += 1;
    else race.slowUntil = race.elapsed + 1400;
    race.cue = gate.collected
      ? `Dapat ${gate.card.latin}! Hebat, lanjut lari!`
      : "Tidak apa-apa! Coba lompat di pagar berikutnya.";
    race.cueUntil = race.elapsed + 2500;
    events.push(gate);
  });
  if (player.finishAt !== null) {
    race.phase = "finished";
    race.place =
      1 +
      race.racers
        .slice(1)
        .filter(
          (runner) =>
            runner.finishAt !== null && runner.finishAt < player.finishAt,
        ).length;
    // Skill rewards never mark cards seen or unlock a learning stage.
    race.earnedXP = rewardChallenge("race:park", race.stars, RACE_GATES.length);
  }
  return events;
}

export function pauseRace() {
  if (state.view !== "race" || state.race?.phase !== "running") return;
  state.race.phase = "paused";
  render();
}

export function resumeRace() {
  if (state.race?.phase !== "paused") return;
  state.race.phase = "running";
  render();
  primeSpeech();
}

export function startRaceLoop() {
  stopRaceLoop();
  let previous = Date.now();
  raceClock = setInterval(() => {
    if (state.view !== "race" || state.race?.phase !== "running") {
      stopRaceLoop();
      return;
    }
    if (document.hidden) {
      pauseRace();
      return;
    }
    const now = Date.now();
    const events = advanceRace(now - previous);
    previous = now;
    events
      .filter((gate) => gate.collected)
      .forEach((gate) => speak(gate.card.arab));
    if (state.race.phase === "finished") render();
    else refresh();
  }, 100);
}
import { afterEach, describe, expect, test, vi } from "vitest";
import { bootApp } from "./helpers/app.js";

afterEach(() => vi.useRealTimers());

async function race() {
  const boot = await bootApp();
  return {
    ...boot,
    ...(await boot.load("games/race.js")),
    ...(await boot.load("lib/state.js")),
    store: await boot.load("app/store.js"),
  };
}

function runToFinish(r, jump = true) {
  for (let i = 0; i < 500 && r.state.race.phase === "running"; i++) {
    const gate = r.state.race.gates.find((g) => g.collected === null);
    if (jump && gate && gate.at - r.state.race.racers[0].distance < 2) r.jumpRace();
    r.advanceRace(100);
  }
}

describe("Lari Bintang", () => {
  test("the race adds three children without replacing Raqi or learning progress", async () => {
    const r = await race();
    const { IMG_MASCOT } = await r.load("data/images.js");
    const { RACE_FRIENDS } = await r.load("data/race.js");
    await r.run(() => {
      r.state.view = "dashboard";
      r.openRace();
    });
    expect(IMG_MASCOT).toBe("assets/images/mascot.webp");
    expect(RACE_FRIENDS).toHaveLength(3);
    expect(r.state.race.returnTo).toBe("dashboard");
    expect(r.state.race.phase).toBe("ready");
    expect(r.app.innerHTML).toContain("Pilih teman lari");
    expect(localStorage.getItem("iqro-ceria-progress-v2")).toBeNull();
  });

  test("timed jumps collect letters, win, and reward improvements only once", async () => {
    const r = await race();
    await r.run(() => {
      r.openRace();
      r.state.race.character = 1;
      r.beginRace();
    });
    expect(r.state.race.racers[0].friend).toBe(1);
    await r.run(() => {
      runToFinish(r);
      r.store.render();
    });
    expect(r.state.race.phase).toBe("finished");
    expect([r.state.race.stars, r.state.race.place, r.getXP()]).toEqual([4, 1, 12]);
    expect(r.app.innerHTML).toContain("Dengarkan lagi hurufnya");
    await r.run(() => {
      r.beginRace();
      runToFinish(r);
    });
    expect(r.getXP()).toBe(12);
  });

  test("missed hurdles slow the player but still allow finishing", async () => {
    const r = await race();
    await r.run(() => {
      r.openRace();
      r.beginRace();
      runToFinish(r, false);
    });
    expect(r.state.race.phase).toBe("finished");
    expect([r.state.race.stars, r.state.race.place, r.getXP()]).toEqual([0, 3, 0]);
    expect(r.jumpRace()).toBe(false);
  });

  test("pause, hidden tabs, repeated taps and navigation cannot advance an abandoned race", async () => {
    const r = await race();
    vi.useFakeTimers();
    await r.run(() => {
      r.openRace();
      r.beginRace();
      r.advanceRace(100);
    });
    expect(r.jumpRace()).toBe(true);
    const jumpEnd = r.state.race.jumpUntil;
    expect(r.jumpRace()).toBe(false);
    await r.run(() => r.pauseRace());
    const elapsed = r.state.race.elapsed;
    r.advanceRace(10000);
    expect(r.state.race.elapsed).toBe(elapsed);
    await r.run(() => r.resumeRace());
    expect(r.state.race.jumpUntil).toBe(jumpEnd);
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    await r.run(() => vi.advanceTimersByTime(100));
    expect(r.state.race.phase).toBe("paused");
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    await r.run(() => {
      r.resumeRace();
      r.state.view = "dashboard";
      r.store.render();
    });
    const left = r.state.race.elapsed;
    await r.run(() => vi.advanceTimersByTime(1000));
    expect(r.state.race.elapsed).toBe(left);
  });
});

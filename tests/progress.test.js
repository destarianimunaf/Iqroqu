import { afterEach, describe, expect, test, vi } from "vitest";
import { bootApp } from "./helpers/app.js";

afterEach(() => vi.useRealTimers());

describe("progress", () => {
  test("daily XP rolls over without resetting lifetime XP or the streak", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 5, 9));
    const { load } = await bootApp();
    const { addXP, getDailyXP, getXP, getStreak } = await load("lib/state.js");
    expect(getDailyXP()).toBe(0);
    addXP(8);
    addXP(12);
    expect([getDailyXP(), getXP(), getStreak()]).toEqual([20, 20, 1]);
    vi.setSystemTime(new Date(2026, 0, 6, 9));
    expect(getDailyXP()).toBe(0);
    expect(getXP()).toBe(20);
    addXP(2);
    expect([getDailyXP(), getXP(), getStreak()]).toEqual([2, 22, 2]);
    localStorage.setItem("iqroqu-daily-xp", "{broken");
    expect(getDailyXP()).toBe(0);
  });

  test("navigation clears an audio retry left by the previous screen", async () => {
    const { load } = await bootApp();
    const { getAudioNote, showAudioRetry } = await load("lib/audio.js");
    const { render } = await load("app/store.js");
    showAudioRetry("Browser meminta satu ketukan untuk mengaktifkan suara.", () => {});
    expect(getAudioNote()).not.toBeNull();
    render();
    expect(getAudioNote()).toBeNull();
  });

  test("the header level changes at 100 XP", async () => {
    const { app, load, show } = await bootApp({ local: { "iqro-ceria-xp": "98", "iqroqu-family-v1": "" } });
    const { addChild } = await load("family/profiles.js");
    addChild({ name: "Aisyah", age: "6-8", avatar: 0 });
    await show("dashboard");
    expect(app.textContent).toContain("Level 1");
    const { addXP } = await load("lib/state.js");
    addXP(2);
    await show("dashboard");
    expect(app.textContent).toContain("Level 2");
  });

  test("cards reward once, unlock the next stage, and continue opens the first unread card", async () => {
    const { load, show, click } = await bootApp();
    const { addChild } = await load("family/profiles.js");
    addChild({ name: "Aisyah", age: "6-8", avatar: 0 });
    const { APP_DATA } = await load("data/lessons.js");
    const s = await load("lib/state.js");
    const first = APP_DATA.iqro.modules[0];
    s.markCardSeen("iqro", first.id, 0);
    const xp = s.getXP();
    s.markCardSeen("iqro", first.id, 0);
    expect(s.getXP()).toBe(xp);
    expect(s.isModuleLocked("iqro", APP_DATA.iqro.modules, 1)).toBe(true);
    await show("dashboard");
    await click("#continueAdventure");
    expect(s.state.view).toBe("lesson");
    expect(s.state.cardIndex).toBe(1);
    first.kartu.forEach((_, i) => s.markCardSeen("iqro", first.id, i));
    expect(s.isModuleLocked("iqro", APP_DATA.iqro.modules, 1)).toBe(false);
    expect(s.getProgress("iqro", first.id).selesai).toBe(true);
    const saved = localStorage.getItem("iqro-ceria-progress-v2");
    await show("dashboard");
    expect(localStorage.getItem("iqro-ceria-progress-v2")).toBe(saved);
  });

  test("reset asks the parent gate before clearing progress", async () => {
    const { load, show, click } = await bootApp();
    const { addChild, unlockParent, lockParent } = await load("family/profiles.js");
    const { pages } = await load("lib/learning.js");
    const s = await load("lib/state.js");
    addChild({ name: "Aisyah", age: "6-8", avatar: 0 });
    s.addXP(5);
    s.markCardSeen("iqro", "jilid1", 0);
    window.confirm = () => true;
    const openReset = async () => {
      pages.settings = 0;
      await show("pengaturan");
      while (!document.querySelector("#setReset")) {
        pages.settings += 1;
        await show("pengaturan");
      }
    };
    lockParent();
    await openReset();
    await click("#setReset");
    expect(s.state.view).toBe("gate");
    expect(localStorage.getItem("iqro-ceria-xp")).not.toBeNull();
    unlockParent();
    await openReset();
    await click("#setReset");
    for (const key of [
      "iqro-ceria-progress-v2",
      "iqro-ceria-xp",
      "iqro-ceria-streak",
      "iqro-ceria-favorit",
      "iqroqu-daily-xp",
    ])
      expect(localStorage.getItem(key), key).toBeNull();
  });

  test("navigation cancels delayed game steps; a live screen still advances", async () => {
    const { load, run } = await bootApp();
    const s = await load("lib/state.js");
    const { render } = await load("app/store.js");
    vi.useFakeTimers();
    const step = vi.fn();
    s.scheduleGameStep(step, 1400);
    await run(() => render());
    vi.advanceTimersByTime(2000);
    expect(step).not.toHaveBeenCalled();
    s.scheduleGameStep(step, 1400);
    vi.advanceTimersByTime(2000);
    expect(step).toHaveBeenCalledOnce();
    expect(s.gameStepTimers.size).toBe(0);
  });
});

import { describe, expect, test } from "vitest";
import { bootApp } from "./helpers/app.js";

describe("learning content", () => {
  test("23 Quran surahs keep their order and 164 ayahs", async () => {
    const { load } = await bootApp();
    const { APP_DATA } = await load("data/lessons.js");
    const modules = APP_DATA.quran.modules;
    expect(modules.slice(0, 6).map((m) => [m.number, m.kartu.length])).toEqual([
      [1, 7],
      [114, 6],
      [113, 5],
      [112, 4],
      [108, 3],
      [103, 3],
    ]);
    expect(modules).toHaveLength(23);
    expect(modules.reduce((n, m) => n + m.kartu.length, 0)).toBe(164);
  });

  test("105 practice cards with distinct written answers", async () => {
    const { load } = await bootApp();
    const { APP_DATA } = await load("data/lessons.js");
    expect(APP_DATA.latihan.modules).toHaveLength(6);
    expect(
      APP_DATA.latihan.modules.every((m) => new Set(m.kartu.map((c) => c.latin)).size === m.kartu.length),
    ).toBe(true);
    expect(APP_DATA.latihan.modules.reduce((n, m) => n + m.kartu.length, 0)).toBe(105);
  });

  test("age exams contain valid, mixed questions and cannot score a double answer", async () => {
    const { load, run } = await bootApp();
    const { startAgeExam, answerChallenge } = await load("games/challenges.js");
    const { state } = await load("lib/state.js");
    for (const [age, count] of [
      ["3-5", 6],
      ["6-8", 8],
      ["9-12", 10],
    ]) {
      await run(() => startAgeExam(age));
      const { questions } = state.challenge;
      expect(questions).toHaveLength(count);
      expect(new Set(questions.map((q) => q.category)).size).toBeGreaterThanOrEqual(3);
      expect(new Set(questions.map((q) => q.mode)).size).toBeGreaterThanOrEqual(2);
      expect(
        questions.every((q) => q.options.includes(q.correct) && new Set(q.options).size === q.options.length),
      ).toBe(true);
      await run(() => answerChallenge(-1));
      expect(state.challenge.chosen).toBeNull();
      await run(() => answerChallenge(questions[0].options.indexOf(questions[0].correct)));
      expect(state.challenge.score).toBe(1);
      await run(() => answerChallenge(0));
      expect(state.challenge.score).toBe(1);
    }
  });

  test("every screen in the map renders without throwing", async () => {
    const { app, load, show } = await bootApp();
    (await load("family/profiles.js")).addChild({ name: "Aisyah", age: "6-8", avatar: 0 });
    for (const view of [
      "dashboard",
      "topics",
      "main",
      "quran",
      "exams",
      "progres",
      "favorit",
      "pengaturan",
      "profiles",
    ]) {
      await show(view, (state) => (state.category ||= "iqro"));
      expect(app.textContent, view).toContain("Dibuat oleh destalabs");
    }
  });
});

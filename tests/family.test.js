import { describe, expect, test } from "vitest";
import { bootApp } from "./helpers/app.js";

async function family(options) {
  const boot = await bootApp(options);
  const profiles = await boot.load("family/profiles.js");
  const { state } = await boot.load("lib/state.js");
  const { render } = await boot.load("app/store.js");
  return { ...boot, ...profiles, state, render };
}

describe("family profiles", () => {
  test("first launch asks the parent to set up the family, without Firebase config", async () => {
    const { app, state, load } = await family({ firebase: false });
    expect(state.view).toBe("family-start");
    expect((await load("family/cloud.js")).cloudConfigured()).toBe(false);
    expect(app.textContent).toContain("Coba dulu tanpa akun");
    expect(app.querySelector('a[href="privacy.html"]')).not.toBeNull();
    expect(app.textContent).not.toContain("Masuk dengan Google");
  });

  test("with the Firebase config, first launch offers Google sign-in", async () => {
    const { app, load } = await family();
    const { FIREBASE_CONFIG } = await load("config/firebase-config.js");
    expect(FIREBASE_CONFIG.projectId).toBe("iqroquid");
    expect(app.textContent).toContain("Masuk dengan Google");
    expect(app.textContent).not.toMatch(/Firebase/);
  });

  test("a parent stays signed in when the account copy cannot be reached", async () => {
    const { run, load, loadFamily, saveFamily } = await family();
    const cloud = await load("family/cloud.js");
    // The Firebase SDK cannot load in tests, like a sync that fails after Google sign-in.
    await run(() => cloud.parentSignedIn({ uid: "u1", email: "ortu@example.com", displayName: "Ortu" }));
    expect(loadFamily()).toMatchObject({ ownerUid: "u1", parent: { uid: "u1", email: "ortu@example.com" } });
    expect(cloud.familySync.state).toBe("error");
    saveFamily({ ...loadFamily(), parent: null });
    await expect(
      run(() => cloud.parentSignedIn({ uid: "u2", email: "lain@example.com" })),
    ).rejects.toBeTruthy();
    expect(loadFamily()).toMatchObject({ ownerUid: "u1", parent: null });
  });

  test("the first child keeps existing progress and is greeted by name", async () => {
    const { app, run, addChild, loadFamily, state, render, load } = await family({
      local: { "iqro-ceria-xp": "40" },
    });
    const { familyStartView } = await load("family/navigation.js");
    const child = addChild({ name: "  Aisyah   Putri  ", age: "6-8", avatar: 1 });
    expect(child.name).toBe("Aisyah Putri");
    expect(loadFamily().activeId).toBe(child.id);
    expect(localStorage.getItem("iqro-ceria-xp")).toBe("40");
    await run(() => {
      state.view = familyStartView();
      render();
    });
    expect(state.view).toBe("dashboard");
    expect(app.textContent).toContain("Selamat datang,");
    expect(app.textContent).toContain("Aisyah Putri!");
  });

  test("switching children swaps progress and keeps each child separate", async () => {
    const { addChild, switchChild, loadFamily, childStats } = await family({
      local: { "iqro-ceria-xp": "40" },
    });
    const aisyah = addChild({ name: "Aisyah", age: "6-8", avatar: 1 });
    const umar = addChild({ name: "Umar", age: "3-5", avatar: 0 });
    switchChild(umar.id);
    expect(localStorage.getItem("iqro-ceria-xp")).toBeNull();
    expect(localStorage.getItem("iqroqu-age-v1")).toBe("3-5");
    localStorage.setItem("iqro-ceria-xp", "15");
    switchChild(aisyah.id);
    expect(localStorage.getItem("iqro-ceria-xp")).toBe("40");
    expect(childStats(loadFamily().profiles.find((c) => c.id === umar.id)).xp).toBe(15);
  });

  test("names are shown as text, never as markup", async () => {
    const { app, addChild, show } = await family();
    addChild({ name: "<b>x</b>", age: "6-8", avatar: 2 });
    await show("profiles");
    expect(app.querySelector(".profile-card b")).toBeNull();
    expect(app.querySelector(".profile-card strong").textContent).toBe("<b>x</b>");
  });

  test("the parent area stays behind the parent gate", async () => {
    const { app, state, show, lockParent, unlockParent } = await family();
    lockParent();
    await show("parent");
    expect(app.querySelector(".gate-card")).not.toBeNull();
    const question = state.gate.question;
    expect(question.choices).toHaveLength(3);
    expect(question.choices).toContain(question.answer);
    unlockParent();
    await show("parent");
    expect(app.textContent).toContain("Perjalanan anak-anak");
  });

  test("a right gate answer opens what it guarded; a wrong one asks a new sum", async () => {
    const { app, state, show, click, lockParent, run } = await family();
    lockParent();
    await show("parent");
    const wrong = state.gate.question.choices.find((n) => n !== state.gate.question.answer);
    await run(() =>
      [...app.querySelectorAll(".gate-choices button")].find((b) => Number(b.textContent) === wrong).click(),
    );
    expect(app.textContent).toContain("Belum tepat");
    const right = state.gate.question.answer;
    await run(() =>
      [...app.querySelectorAll(".gate-choices button")].find((b) => Number(b.textContent) === right).click(),
    );
    expect(app.textContent).toContain("Perjalanan anak-anak");
    await click("#parentAddChild");
    expect(state.view).toBe("child-form");
  });

  test("parent controls ask the gate again once it expires", async () => {
    const { state, show, click, lockParent, unlockParent } = await family();
    unlockParent();
    await show("parent");
    lockParent();
    await click("#parentAddChild");
    expect(state.view).toBe("gate");
    unlockParent();
    await show("parent");
    await click("#parentSettings");
    expect(state.view).toBe("pengaturan");
  });

  test("with several children, play waits until this launch picks a player", async () => {
    const { state, show, addChild, switchChild, loadFamily } = await family();
    addChild({ name: "Aisyah", age: "6-8", avatar: 1 });
    addChild({ name: "Umar", age: "3-5", avatar: 0 });
    sessionStorage.removeItem("iqroqu-child-picked");
    await show("lesson");
    expect(state.view).toBe("profiles");
    switchChild(loadFamily().profiles[0].id);
    await show("dashboard");
    expect(state.view).toBe("dashboard");
  });

  test("merging devices keeps the newer child copy and honours removals", async () => {
    const { mergeFamilies } = await family();
    const merged = mergeFamilies(
      {
        profiles: [
          { id: "a", name: "Old", updatedAt: 1 },
          { id: "b", name: "Gone", updatedAt: 5 },
        ],
        removed: [],
        activeId: "a",
      },
      {
        profiles: [
          { id: "a", name: "New", updatedAt: 2 },
          { id: "c", name: "Other", updatedAt: 1 },
        ],
        removed: ["b"],
      },
    );
    expect(merged.profiles.map((c) => c.name).sort()).toEqual(["New", "Other"]);
    expect(merged.activeId).toBe("a");
  });
});

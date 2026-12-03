import { act } from "react";
import { vi } from "vitest";

// Boots a fresh copy of the app (new module instances, empty storage) into jsdom.
// `firebase: false` runs it as if src/config/firebase-config.js were null.
export async function bootApp({ local = {}, session = {}, firebase = true } = {}) {
  vi.resetModules();
  if (firebase) vi.doUnmock("../../src/config/firebase-config.js");
  else vi.doMock("../../src/config/firebase-config.js", () => ({ FIREBASE_CONFIG: null }));
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("iqro-ceria-music", "off");
  sessionStorage.setItem("iqroqu-intro-seen-v2", "1");
  for (const [key, value] of Object.entries(local)) localStorage.setItem(key, value);
  for (const [key, value] of Object.entries(session)) sessionStorage.setItem(key, value);
  document.body.innerHTML = '<div class="app" id="app"></div>';
  await act(async () => {
    await import("../../src/main.jsx");
  });
  const app = document.getElementById("app");
  const load = (path) => import(/* @vite-ignore */ "../../src/" + path);
  // Runs app code inside act() so React commits before the next assertion.
  const run = async (fn) => {
    let result;
    await act(async () => {
      result = await fn();
    });
    return result;
  };
  const click = (selector) =>
    run(() => {
      const target = document.querySelector(selector);
      if (!target) throw new Error("Missing " + selector);
      target.click();
    });
  const show = async (view, change) => {
    const { state } = await load("lib/state.js");
    const { render } = await load("app/store.js");
    await run(() => {
      change?.(state);
      state.view = view;
      render();
    });
  };
  return { app, load, run, click, show };
}

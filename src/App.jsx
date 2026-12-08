import { useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { getRenderCount, render } from "./app/store.js";
import { FOCUSED_VIEWS, VIEW_RULES } from "./app/views.js";
import BottomNav from "./components/BottomNav.jsx";
import MusicButton from "./components/MusicButton.jsx";
import EchoPanel from "./components/EchoPanel.jsx";
import WelcomeDialog from "./components/WelcomeDialog.jsx";
import { useAppVersion } from "./hooks/useStore.js";
import { updateMusicPlayback } from "./lib/audio.js";
import { readerTranslation } from "./lib/learning.js";
import { state } from "./lib/state.js";
import { echoPanelTarget, subscribeEchoPanel } from "./voice/echo-panel.js";
import { CategoryHome, Dashboard, MainPage, Topics } from "./screens/World.jsx";
import Lesson from "./screens/Lesson.jsx";
import { Favorit, Pengaturan, Progres } from "./screens/Menu.jsx";
import { GameHub, Match, Order, Quiz, Sheet, TrueFalse } from "./screens/Games.jsx";
import { Challenge, Exams } from "./screens/Challenges.jsx";
import PlayLab from "./screens/PlayLab.jsx";
import Race from "./screens/Race.jsx";
import { QuranHome, QuranReader, redrawReader } from "./screens/Quran.jsx";
import EchoGame from "./screens/EchoGame.jsx";
import { ChildForm, FamilyStart, Parent, ParentGate, Profiles } from "./screens/Family.jsx";

// Every screen in one table. Where "Kembali" goes lives in src/app/views.js.
const SCREENS = {
  dashboard: Dashboard,
  topics: Topics,
  "category-home": CategoryHome,
  lesson: Lesson,
  gamehub: GameHub,
  quiz: Quiz,
  match: Match,
  order: Order,
  tf: TrueFalse,
  sheet: Sheet,
  quran: QuranHome,
  reader: QuranReader,
  exams: Exams,
  challenge: Challenge,
  race: Race,
  playlab: PlayLab,
  echo: EchoGame,
  main: MainPage,
  progres: Progres,
  favorit: Favorit,
  pengaturan: Pengaturan,
  "family-start": FamilyStart,
  profiles: Profiles,
  gate: ParentGate,
  "child-form": ChildForm,
  parent: Parent,
};

export default function App() {
  useAppVersion();
  const view = state.view;
  const CurrentScreen = SCREENS[view] || Dashboard;

  useLayoutEffect(() => {
    const root = document.getElementById("app");
    root.classList.toggle("dashboard-view", view === "dashboard");
    root.dataset.view = view;
    document.documentElement.classList.toggle("game-session", FOCUSED_VIEWS.includes(view));
  }, [view]);
  useEffect(() => updateMusicPlayback(), [view]);
  useEffect(() => {
    // Re-page menus and the Quran reader after rotation without interrupting a live game.
    // While the child types or records a Tirukan attempt, the redraw waits until they finish.
    let timer;
    let pending = false;
    let compact = window.innerHeight < 600;
    const relayout = () => {
      if (echoPanelTarget() || document.activeElement?.matches?.("input, textarea, select")) {
        pending = true;
        return;
      }
      pending = false;
      const compactChanged = window.innerHeight < 600 !== compact;
      compact = window.innerHeight < 600;
      if (state.view === "reader") {
        if (readerTranslation || compactChanged) redrawReader();
      } else if (!VIEW_RULES[state.view]?.live) render();
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(relayout, 150);
    };
    const retry = () => {
      if (pending) setTimeout(relayout, 0);
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("focusout", retry);
    const unsubscribe = subscribeEchoPanel(retry);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("focusout", retry);
      unsubscribe();
    };
  }, []);

  return (
    <>
      <CurrentScreen key={getRenderCount()} />
      {createPortal(
        <>
          <MusicButton />
          <BottomNav />
          <WelcomeDialog />
          <EchoPanel />
        </>,
        document.body,
      )}
    </>
  );
}

import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { render } from "./app/store.js";
import { familyStartView } from "./family/navigation.js";
import { resumeParentSession } from "./family/cloud.js";
import { showWelcome, welcomeSeen } from "./lib/intro.js";
import { state } from "./lib/state.js";
import { installDevHooks } from "./lib/dev-hooks.js";
import { protectProductionBuild } from "./lib/protect.js";
import "./lib/effects.js";
import "./lib/layout.js";
import "./styles/base.css";
import "./styles/game.css";
import "./styles/playful.css";
import "./styles/world.css";
import "./styles/race.css";
import "./styles/controls.css";
import "./styles/motion.css";
import "./styles/mobile.css";
import "./styles/playlab.css";
import "./styles/voice.css";
import "./styles/scrapbook.css";
import "./styles/family.css";

if (import.meta.env.PROD) protectProductionBuild();
if (import.meta.env.DEV) installDevHooks();

state.view = familyStartView();
resumeParentSession();
render();
createRoot(document.getElementById("app")).render(<App />);
if (!welcomeSeen()) showWelcome();

// Installed web app: cache files for offline play. Native builds load from the
// app bundle, and plain http (except localhost) cannot register a worker.
if (import.meta.env.PROD && window.isSecureContext && navigator.serviceWorker && !window.Capacitor)
  navigator.serviceWorker.register("sw.js").catch(() => {});

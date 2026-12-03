// Development only: scripts/check_mobile_layout.py drives screens through
// window.__iqroqu. Production builds drop this module.
import { render } from "../app/store.js";
import { APP_DATA } from "../data/lessons.js";
import { addChild, loadFamily, lockParent, switchChild, unlockParent } from "../family/profiles.js";
import { openChildForm } from "../family/navigation.js";
import { answerLab, startPlayLab } from "../games/playlab.js";
import { startEchoGame } from "../voice/echo-game.js";
import { openEchoPanel } from "../voice/echo-panel.js";
import { giveVoiceConsent } from "../voice/recorder.js";
import { stopMusic, stopSpeech } from "./audio.js";
import { openModule, pages, saveAge, setReader } from "./learning.js";
import { state } from "./state.js";

export function installDevHooks() {
  window.__iqroqu = {
    state,
    render,
    pages,
    saveAge,
    openModule,
    setReader,
    startPlayLab,
    answerLab,
    startEchoGame,
    openEchoPanel,
    giveVoiceConsent,
    APP_DATA,
    loadFamily,
    addChild,
    switchChild,
    openChildForm,
    unlockParent,
    lockParent,
    stopMusic,
    stopSpeech,
  };
}

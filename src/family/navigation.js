import { AGE_GROUPS } from "../data/adventures.js";
import {
  activeChild,
  childPickedThisLaunch,
  loadFamily,
  parentGateQuestion,
  parentUnlocked,
} from "./profiles.js";
import { ageGroup, goTo } from "../lib/learning.js";
import { state } from "../lib/state.js";

// Layar keluarga: persiapan pertama, pilih pemain, gerbang orang tua,
// formulir profil anak, dan Ruang orang tua.
export const PRIVACY_URL = "privacy.html";

export function ageLabel(id) {
  return AGE_GROUPS.find((group) => group.id === id)?.label || "";
}

// Asks the gate question, then runs `next` (it is skipped while still unlocked).
export function withParentGate(next) {
  if (parentUnlocked()) return next();
  state.gate = { next, returnTo: state.view, question: parentGateQuestion(), wrong: false };
  goTo("gate");
}

export function openChildForm(id, returnTo) {
  const child = loadFamily().profiles.find((c) => c.id === id);
  state.childForm = {
    id,
    returnTo,
    name: child?.name || "",
    age: child?.age || ageGroup().id,
    avatar: child?.avatar || 0,
  };
  goTo("child-form");
}

// First launch sets up the family; with several children, each launch asks who plays.
export function familyStartView() {
  const family = loadFamily();
  if (!family.profiles.length) return "family-start";
  if (!activeChild(family) || (family.profiles.length > 1 && !childPickedThisLaunch())) return "profiles";
  return "dashboard";
}

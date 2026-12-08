// Production only: no right-click menu and no developer-tools shortcuts.
// This only discourages casual copying. Code sent to a browser can still be read
// by someone determined, so nothing secret may ever live in the app.
const BLOCKED_KEYS = [
  (e) => e.key === "F12",
  (e) => (e.ctrlKey || e.metaKey) && e.shiftKey && ["I", "J", "C", "K"].includes(e.key.toUpperCase()),
  (e) => (e.ctrlKey || e.metaKey) && e.altKey && ["I", "J", "C"].includes(e.key.toUpperCase()),
  (e) => (e.ctrlKey || e.metaKey) && ["U", "S"].includes(e.key.toUpperCase()),
];

export function protectProductionBuild() {
  document.addEventListener("contextmenu", (event) => {
    // Typing fields keep the menu, so a parent can still paste a name.
    if (!event.target.closest?.("input, textarea")) event.preventDefault();
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (BLOCKED_KEYS.some((blocked) => blocked(event))) event.preventDefault();
    },
    true,
  );
}

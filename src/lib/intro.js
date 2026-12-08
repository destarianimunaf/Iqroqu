// Intro promosi dapat dilewati atau diputar ulang; tidak mengubah progres.
export const WELCOME_SEEN_KEY = "iqroqu-intro-seen-v2";

let open = false;
const listeners = new Set();
export function subscribeWelcome(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function welcomeOpen() {
  return open;
}
function setOpen(next) {
  open = next;
  listeners.forEach((listener) => listener());
}
export function showWelcome() {
  setOpen(true);
}
export function welcomeClosed() {
  setOpen(false);
  try {
    sessionStorage.setItem(WELCOME_SEEN_KEY, "1");
  } catch (_) {
    /* Private mode. */
  }
}
export function welcomeSeen() {
  try {
    return Boolean(sessionStorage.getItem(WELCOME_SEEN_KEY));
  } catch (_) {
    return false;
  }
}

// The "Hebat! / Coba lagi" card shown after an answer. It lives until the next
// render() (like the old redrawn screen) or for one second, whichever is first.
import { getRenderCount } from "./store.js";
import { scheduleGameStep } from "../lib/state.js";

let feedback = null;
const listeners = new Set();

export function subscribeFeedback(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export function getFeedback() {
  return feedback;
}
function publish(next) {
  feedback = next;
  listeners.forEach((listener) => listener());
}

// `targets` are CSS selectors of the answer buttons to mark right or wrong.
export function showAnswerFeedback(correct, targets = [], message) {
  const shown = {
    correct,
    targets,
    message,
    screen: getRenderCount(),
    visible: true,
    id: (feedback?.id || 0) + 1,
  };
  publish(shown);
  scheduleGameStep(() => {
    if (feedback === shown) publish({ ...shown, visible: false });
  }, 1000);
}

import { useSyncExternalStore } from "react";
import { getFeedback, subscribeFeedback } from "../app/feedback.js";
import { getVersion, subscribe } from "../app/store.js";
import { getAudioNote, subscribeAudioNote } from "../lib/audio.js";

// Re-renders the caller whenever game logic calls render() or refresh().
export function useAppVersion() {
  return useSyncExternalStore(subscribe, getVersion);
}
export function useFeedback() {
  return useSyncExternalStore(subscribeFeedback, getFeedback);
}
export function useAudioNote() {
  return useSyncExternalStore(subscribeAudioNote, getAudioNote);
}

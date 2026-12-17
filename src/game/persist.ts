import { SAVE_KEY } from "./flow.ts";
import type { AppState } from "./types.ts";

const SCREENS = new Set([
  "title",
  "howto",
  "codex",
  "class",
  "map",
  "combat",
  "reward",
  "upgrade",
  "shop",
  "event",
  "puzzles",
  "victory",
  "defeat",
  "puzzle-end",
]);

export function loadSave(): AppState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as AppState;
    if (!data || !SCREENS.has(data.screen) || !data.meta || !data.settings) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* quota piena: la partita resta in memoria */
  }
}

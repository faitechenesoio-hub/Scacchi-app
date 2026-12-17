import { useEffect, useState } from "react";
import { GameContext } from "@/components/ardesia/game-context";
import { Screen } from "@/components/ardesia/views";
import { buzz, playSfx, resumeAudio, unlockAudio } from "@/game/audio";
import { endTurn, initialApp, undoPlay } from "@/game/flow";
import { loadSave, saveState } from "@/game/persist";
import type { AppState } from "@/game/types";

type Cue = "tap" | "slide" | "leap" | "hit" | "shield" | "combo" | "win" | "lose" | "undo" | null;

function cueOf(prev: AppState, next: AppState): Cue {
  if (next.screen === "victory" && prev.screen !== "victory") return "win";
  if (next.screen === "defeat" && prev.screen !== "defeat") return "lose";
  const a = prev.combat;
  const b = next.combat;
  if (!b || a === b) {
    if (next.selectedCard && next.selectedCard !== prev.selectedCard) return "tap";
    return null;
  }
  if (b.phase === "won" && a?.phase !== "won") return "win";
  if (b.phase === "lost" && a?.phase !== "lost") return "lose";
  const last = b.feed[b.feed.length - 1] ?? "";
  if (last.includes("annullata")) return "undo";
  if (b.playsThisTurn > (a?.playsThisTurn ?? 0) && b.playsThisTurn >= 3 && b.playsThisTurn % 2 === 1) return "combo";
  if (last.includes("scudo") || last.includes("Bastione") || last.includes("copre")) return "shield";
  if (last.includes("colpisce") || last.includes("cade") || last.includes("Cadi")) return "hit";
  if (last.includes("Cavallo")) return "leap";
  if (last.includes("Torre") || last.includes("Alfiere") || last.includes("Regina") || last.includes("Raggio")) return "slide";
  if (b.playsThisTurn !== a?.playsThisTurn) return "tap";
  return null;
}

export function GameApp() {
  const [state, setState] = useState<AppState>(initialApp);
  const [booted, setBooted] = useState(false);
  const [showIdea, setShowIdea] = useState(false);

  useEffect(() => {
    const saved = loadSave();
    if (saved) setState(saved);
    setBooted(true);
    const onVis = () => {
      if (document.visibilityState === "visible") resumeAudio();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (booted) saveState(state);
  }, [state, booted]);

  function act(fn: (current: AppState) => AppState) {
    unlockAudio();
    setState((prev) => {
      const next = fn(prev);
      const cue = cueOf(prev, next);
      if (cue && !prev.settings.muted) playSfx(cue);
      if (cue && prev.settings.haptic && (cue === "hit" || cue === "win" || cue === "lose")) buzz(16);
      return next;
    });
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (event.key === "z" || event.key === "Z") act(undoPlay);
      if (event.key === "Enter") act(endTurn);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <GameContext.Provider value={{ state, act, showIdea, setShowIdea }}>
      <Screen />
    </GameContext.Provider>
  );
}

import { createContext, useContext } from "react";
import type { AppState } from "@/game/types";

export type Act = (fn: (state: AppState) => AppState) => void;

type GameContextValue = {
  state: AppState;
  act: Act;
  showIdea: boolean;
  setShowIdea: (value: boolean) => void;
};

export const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error("Schermata fuori dal gioco");
  return value;
}

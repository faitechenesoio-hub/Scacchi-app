/** Modello dati di Ardesia. Niente logica qui: solo forme condivise da motore e UI. */

export type Pos = { x: number; y: number };

export type Dir = { x: number; y: number };

export type TileKind = "floor" | "pillar" | "brazier" | "exit";

export type PieceKind =
  | "pawn"
  | "rook"
  | "bishop"
  | "knight"
  | "queen"
  | "king"
  | "slash"
  | "bastion"
  | "reposition"
  | "arcane";

/** Sigilli: al massimo due per carta. */
export type Seal = "damage" | "shield" | "healOnKill" | "push" | "draw";

export type Card = {
  uid: string;
  kind: PieceKind;
  seals: Seal[];
};

export type ClassId = "errant" | "siege" | "arcane";

export type RelicId =
  | "knightVeil"
  | "rookTip"
  | "pawnRing"
  | "slateHeart"
  | "comboSeal"
  | "lantern";

export type EnemyKind =
  | "goblin"
  | "lancer"
  | "gargoyle"
  | "cultist"
  | "knight"
  | "mimic"
  | "brazier"
  | "warden"
  | "sentinel"
  | "lichking";

/**
 * Intenzione bloccata all'inizio del turno del giocatore.
 * In fase nemici si esegue QUESTA, non un ricalcolo: se ti sposti, il colpo manca.
 */
export type Intent =
  | { type: "wait"; label: string }
  | { type: "guard"; shield: number; stone?: boolean; label: string }
  | { type: "move"; to: Pos; label: string }
  | { type: "attack"; squares: Pos[]; damage: number; label: string }
  | { type: "moveAttack"; to: Pos; squares: Pos[]; damage: number; label: string }
  | { type: "summon"; kind: EnemyKind; at: Pos; hp: number; name?: string; label: string }
  | { type: "pulse"; squares: Pos[]; damage: number; label: string };

export type Enemy = {
  id: string;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: number;
  armor: number;
  /** I mimic chiusi sembrano forzieri finché non sono adiacenti o colpiti. */
  revealed: boolean;
  phase: number;
  summoned: boolean;
  intent: Intent | null;
  /** Se presente, sostituisce l'IA (puzzle a soluzione certa). */
  script?: Intent[];
  power?: number;
};

export type Hero = {
  x: number;
  y: number;
  facing: Dir;
  hp: number;
  maxHp: number;
  shield: number;
  baseShield: number;
  classId: ClassId;
};

export type Goal =
  | { type: "clear" }
  | { type: "reach"; x: number; y: number }
  | { type: "survive"; turns: number }
  | { type: "kill"; id: string };

export type Phase = "player" | "won" | "lost";

export type CombatState = {
  mode: "run" | "puzzle";
  puzzleId?: number;
  title: string;
  width: number;
  height: number;
  tiles: TileKind[];
  hero: Hero;
  enemies: Enemy[];
  draw: Card[];
  hand: Card[];
  discard: Card[];
  handLimit: number;
  turn: number;
  playsThisTurn: number;
  playsTotal: number;
  lastCard: Card | null;
  hitIds: string[];
  multiAwarded: boolean;
  feed: string[];
  phase: Phase;
  loss: string;
  undo: CombatState[];
  goal: Goal;
  maxTurns?: number;
  maxPlays?: number;
  relics: RelicId[];
  fixedDeck: boolean;
  rng: number;
  hint: string;
  idea: string;
  phasesSurvived: number;
  slain: number;
};

export type TargetMode = "slide" | "leap" | "step" | "strike" | "blink";

export type Target = {
  x: number;
  y: number;
  mode: TargetMode;
  enemyId?: string;
  damage: number;
};

export type Step =
  | { play: string; x: number; y: number }
  | { play: string }
  | "pass";

export type RunNodeKind = "combat" | "elite" | "boss" | "shop" | "event";

export type RunNode = {
  kind: RunNodeKind;
  name: string;
  blurb: string;
  roomSeed: number;
  variant: number;
};

export type RunState = {
  seed: number;
  rng: number;
  classId: ClassId;
  hp: number;
  maxHp: number;
  baseShield: number;
  gold: number;
  deck: Card[];
  relics: RelicId[];
  act: 1 | 2 | 3;
  node: number;
  acts: { name: string; epithet: string; nodes: RunNode[] }[];
  kills: number;
  roomsCleared: number;
};

export type Screen =
  | "title"
  | "howto"
  | "codex"
  | "class"
  | "map"
  | "combat"
  | "reward"
  | "upgrade"
  | "shop"
  | "event"
  | "puzzles"
  | "victory"
  | "defeat"
  | "puzzle-end";

export type Offer =
  | { id: string; kind: "card"; card: Card }
  | { id: string; kind: "heal"; amount: number }
  | { id: string; kind: "gold"; amount: number }
  | { id: string; kind: "relic"; relic: RelicId }
  | { id: string; kind: "upgrade"; seal: Seal };

export type ShopItem = {
  id: string;
  cost: number;
  sold: boolean;
  offer: Offer;
};

export type Meta = {
  puzzlesSolved: number[];
  bestAct: number;
  wins: number;
  losses: number;
  kills: number;
};

export type Settings = {
  muted: boolean;
  haptic: boolean;
};

export type AppState = {
  screen: Screen;
  settings: Settings;
  meta: Meta;
  run: RunState | null;
  combat: CombatState | null;
  selectedCard: string | null;
  offers: Offer[];
  /** Sigillo in attesa della carta da potenziare. */
  pendingSeal: Seal | null;
  pendingGold: number;
  shopItems: ShopItem[];
  eventVariant: number;
  inspectId: string | null;
  puzzleWon: boolean;
  /** Dopo aver scelto un sigillo, dove si torna una volta applicato. */
  upgradeFrom: "reward" | "shop" | "event" | null;
};

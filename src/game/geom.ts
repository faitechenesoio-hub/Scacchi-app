import type { CombatState, Dir, Enemy, Pos } from "./types.ts";

export const NORTH: Dir = { x: 0, y: -1 };
export const ORTHO: Dir[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];
export const DIAG: Dir[] = [
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];
export const ALL8: Dir[] = [...ORTHO, ...DIAG];

export const KNIGHT_OFFSETS: Dir[] = [
  { x: 1, y: 2 },
  { x: 2, y: 1 },
  { x: -1, y: 2 },
  { x: -2, y: 1 },
  { x: 1, y: -2 },
  { x: 2, y: -1 },
  { x: -1, y: -2 },
  { x: -2, y: -1 },
];

export function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

export function inBounds(state: { width: number; height: number }, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < state.width && y < state.height;
}

export function tileAt(state: CombatState, x: number, y: number) {
  return state.tiles[y * state.width + x]!;
}

export function enemyAt(state: CombatState, x: number, y: number): Enemy | undefined {
  return state.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
}

export function isPillar(state: CombatState, x: number, y: number): boolean {
  return !inBounds(state, x, y) || tileAt(state, x, y) === "pillar";
}

/** Casella in cui un pezzo può fermarsi (non un pilastro). I bracieri si calpestano. */
export function standable(state: CombatState, x: number, y: number): boolean {
  return inBounds(state, x, y) && tileAt(state, x, y) !== "pillar";
}

export function occupied(state: CombatState, x: number, y: number): boolean {
  if (state.hero.x === x && state.hero.y === y) return true;
  return !!enemyAt(state, x, y);
}

export function chebyshev(a: Pos, b: Pos): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function sign(n: number): number {
  return n === 0 ? 0 : n > 0 ? 1 : -1;
}

/** Caselle dal passo successivo fino a `to` incluso. `from` e `to` devono essere allineati. */
export function cellsAlong(from: Pos, to: Pos): Pos[] {
  const dx = sign(to.x - from.x);
  const dy = sign(to.y - from.y);
  const cells: Pos[] = [];
  let x = from.x + dx;
  let y = from.y + dy;
  for (let i = 0; i < 16; i++) {
    cells.push({ x, y });
    if (x === to.x && y === to.y) break;
    x += dx;
    y += dy;
  }
  return cells;
}

/**
 * Cammina su una retta ortogonale o diagonale.
 * Si ferma prima di un pilastro. Il primo nemico è incluso e chiude la retta.
 */
export function walkRay(
  state: CombatState,
  ox: number,
  oy: number,
  dir: Dir,
  max = 16,
): { x: number; y: number; enemyId?: string }[] {
  const out: { x: number; y: number; enemyId?: string }[] = [];
  let x = ox + dir.x;
  let y = oy + dir.y;
  for (let i = 0; i < max; i++) {
    if (!inBounds(state, x, y)) break;
    if (tileAt(state, x, y) === "pillar") break;
    const foe = enemyAt(state, x, y);
    if (foe) {
      out.push({ x, y, enemyId: foe.id });
      break;
    }
    if (state.hero.x === x && state.hero.y === y) break;
    out.push({ x, y });
    x += dir.x;
    y += dir.y;
  }
  return out;
}

export function samePos(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function fileName(x: number): string {
  return String.fromCharCode(97 + x);
}

export function rankName(y: number, height: number): string {
  return String(height - y);
}

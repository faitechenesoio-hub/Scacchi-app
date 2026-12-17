import { bastionGain, strikeDamage } from "./catalog.ts";
import {
  ALL8,
  DIAG,
  KNIGHT_OFFSETS,
  ORTHO,
  enemyAt,
  inBounds,
  standable,
  walkRay,
} from "./geom.ts";
import type { Card, CombatState, Dir, Target } from "./types.ts";

function ctxOf(state: CombatState) {
  return {
    classId: state.hero.classId,
    relics: state.relics,
    playsBefore: state.playsThisTurn,
  };
}

function attackTarget(
  state: CombatState,
  card: Card,
  x: number,
  y: number,
  mode: Target["mode"],
  enemyId: string,
): Target {
  return { x, y, mode, enemyId, damage: strikeDamage(card, ctxOf(state)) };
}

function moveTarget(x: number, y: number, mode: Target["mode"]): Target {
  return { x, y, mode, damage: 0 };
}

/**
 * Bersagli legali della carta dalla posizione ATTUALE dell'eroe.
 * Solo queste caselle si evidenziano e si accettano.
 *
 * Atterraggio:
 * - slide (Torre, Alfiere, Regina): caselle vuote della retta, oppure il primo nemico.
 * - leap (Cavallo): salto a L, anche sopra ostacoli.
 * - step (Re, Pedone): un passo. Il Pedone avanza solo sul vuoto e cattura solo in diagonale avanti.
 * - strike (Fendente, Raggio): colpisci e non ti muovi.
 * - blink (Riposizionamento): un passo sul vuoto, niente attacco.
 * Il Bastione non ha caselle: si gioca da solo.
 */
export function legalTargets(state: CombatState, card: Card): Target[] {
  switch (card.kind) {
    case "rook":
      return slide(state, card, ORTHO);
    case "bishop":
      return slide(state, card, DIAG);
    case "queen":
      return slide(state, card, [...ORTHO, ...DIAG]);
    case "knight":
      return leap(state, card);
    case "king":
      return kingSteps(state, card);
    case "pawn":
      return pawnSteps(state, card);
    case "slash":
      return slash(state, card);
    case "arcane":
      return arcane(state, card);
    case "reposition":
      return blinks(state);
    case "bastion":
      return [];
    default:
      return [];
  }
}

function slide(state: CombatState, card: Card, dirs: Dir[]): Target[] {
  const out: Target[] = [];
  for (const dir of dirs) {
    for (const cell of walkRay(state, state.hero.x, state.hero.y, dir)) {
      if (cell.enemyId) out.push(attackTarget(state, card, cell.x, cell.y, "slide", cell.enemyId));
      else out.push(moveTarget(cell.x, cell.y, "slide"));
    }
  }
  return out;
}

function leap(state: CombatState, card: Card): Target[] {
  const out: Target[] = [];
  for (const o of KNIGHT_OFFSETS) {
    const x = state.hero.x + o.x;
    const y = state.hero.y + o.y;
    if (!standable(state, x, y)) continue;
    const foe = enemyAt(state, x, y);
    if (foe) out.push(attackTarget(state, card, x, y, "leap", foe.id));
    else if (state.hero.x !== x || state.hero.y !== y) out.push(moveTarget(x, y, "leap"));
  }
  return out;
}

function kingSteps(state: CombatState, card: Card): Target[] {
  const out: Target[] = [];
  for (const d of ALL8) {
    const x = state.hero.x + d.x;
    const y = state.hero.y + d.y;
    if (!standable(state, x, y)) continue;
    const foe = enemyAt(state, x, y);
    if (foe) out.push(attackTarget(state, card, x, y, "step", foe.id));
    else out.push(moveTarget(x, y, "step"));
  }
  return out;
}

function pawnSteps(state: CombatState, card: Card): Target[] {
  const out: Target[] = [];
  const f = state.hero.facing;
  const fx = state.hero.x + f.x;
  const fy = state.hero.y + f.y;
  if (standable(state, fx, fy) && !enemyAt(state, fx, fy)) {
    out.push(moveTarget(fx, fy, "step"));
  }
  const perps: Dir[] = f.x === 0 ? [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
  ] : [
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  for (const p of perps) {
    const x = state.hero.x + f.x + p.x;
    const y = state.hero.y + f.y + p.y;
    if (!standable(state, x, y)) continue;
    const foe = enemyAt(state, x, y);
    if (foe) out.push(attackTarget(state, card, x, y, "step", foe.id));
  }
  if (state.relics.includes("pawnRing")) {
    for (const p of perps) {
      const x = state.hero.x + p.x;
      const y = state.hero.y + p.y;
      if (!standable(state, x, y) || enemyAt(state, x, y)) continue;
      if (!out.some((t) => t.x === x && t.y === y)) out.push(moveTarget(x, y, "step"));
    }
  }
  return out;
}

function slash(state: CombatState, card: Card): Target[] {
  const out: Target[] = [];
  for (const d of ORTHO) {
    const x = state.hero.x + d.x;
    const y = state.hero.y + d.y;
    if (!inBounds(state, x, y)) continue;
    const foe = enemyAt(state, x, y);
    if (foe) out.push(attackTarget(state, card, x, y, "strike", foe.id));
  }
  return out;
}

function arcane(state: CombatState, card: Card): Target[] {
  const out: Target[] = [];
  for (const dir of DIAG) {
    for (const cell of walkRay(state, state.hero.x, state.hero.y, dir)) {
      if (cell.enemyId) {
        out.push(attackTarget(state, card, cell.x, cell.y, "strike", cell.enemyId));
        break;
      }
    }
  }
  return out;
}

function blinks(state: CombatState): Target[] {
  const out: Target[] = [];
  for (const d of ALL8) {
    const x = state.hero.x + d.x;
    const y = state.hero.y + d.y;
    if (!standable(state, x, y) || enemyAt(state, x, y)) continue;
    out.push(moveTarget(x, y, "blink"));
  }
  return out;
}

export function isSelfCast(card: Card): boolean {
  return card.kind === "bastion";
}

export function selfCastPreview(state: CombatState, card: Card): number {
  return card.kind === "bastion" ? bastionGain(card, state.hero.classId) : 0;
}

import { enemyInfo } from "./catalog.ts";
import {
  ALL8,
  ORTHO,
  chebyshev,
  enemyAt,
  inBounds,
  isPillar,
  standable,
  tileAt,
} from "./geom.ts";
import type { CombatState, Dir, Enemy, EnemyKind, Intent, Pos } from "./types.ts";

const POWER: Record<EnemyKind, number> = {
  goblin: 2,
  lancer: 3,
  gargoyle: 4,
  cultist: 2,
  knight: 4,
  mimic: 3,
  brazier: 2,
  warden: 3,
  sentinel: 3,
  lichking: 4,
};

export function powerOf(enemy: Enemy): number {
  return enemy.power ?? POWER[enemy.kind];
}

export function initiative(kind: EnemyKind): number {
  switch (kind) {
    case "goblin":
      return 10;
    case "mimic":
      return 12;
    case "brazier":
      return 16;
    case "knight":
      return 18;
    case "lancer":
      return 22;
    case "gargoyle":
      return 26;
    case "cultist":
      return 30;
    case "sentinel":
      return 34;
    case "warden":
      return 36;
    case "lichking":
      return 40;
    default:
      return 20;
  }
}

export function intentDamage(intent: Intent | null): number {
  if (!intent) return 0;
  if (intent.type === "attack" || intent.type === "moveAttack" || intent.type === "pulse") {
    return intent.damage;
  }
  return 0;
}

export function intentStrikeSquares(intent: Intent | null): Pos[] {
  if (!intent) return [];
  if (intent.type === "attack" || intent.type === "moveAttack" || intent.type === "pulse") {
    return intent.squares;
  }
  return [];
}

/** Mappa "x,y" → danno totale se l'eroe è lì quando i nemici agiscono. */
export function threatMap(state: CombatState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const dmg = intentDamage(e.intent);
    if (dmg <= 0) continue;
    for (const s of intentStrikeSquares(e.intent)) {
      const k = `${s.x},${s.y}`;
      map[k] = (map[k] ?? 0) + dmg;
    }
  }
  return map;
}

function livingOther(state: CombatState, self: Enemy, x: number, y: number): boolean {
  return state.enemies.some((e) => e.hp > 0 && e.id !== self.id && e.x === x && e.y === y);
}

function blocked(state: CombatState, self: Enemy, x: number, y: number): boolean {
  if (!standable(state, x, y)) return true;
  if (state.hero.x === x && state.hero.y === y) return true;
  if (livingOther(state, self, x, y)) return true;
  return false;
}

/** Passo più utile entro `maxSteps`, senza passare da pilastri o corpi. */
function bfsToward(state: CombatState, self: Enemy, goal: Pos, maxSteps: number, dirs: Dir[]): Pos | null {
  type Node = Pos & { s: number };
  const q: Node[] = [{ x: self.x, y: self.y, s: 0 }];
  const seen = new Set([`${self.x},${self.y}`]);
  let best: Pos | null = null;
  let bestD = chebyshev(self, goal);
  while (q.length) {
    const cur = q.shift()!;
    if (cur.s > 0) {
      const d = chebyshev(cur, goal);
      if (d < bestD) {
        bestD = d;
        best = { x: cur.x, y: cur.y };
      }
    }
    if (cur.s >= maxSteps) continue;
    for (const dir of dirs) {
      const x = cur.x + dir.x;
      const y = cur.y + dir.y;
      const k = `${x},${y}`;
      if (seen.has(k) || blocked(state, self, x, y)) continue;
      seen.add(k);
      q.push({ x, y, s: cur.s + 1 });
    }
  }
  return best;
}

function nearestEmpty(state: CombatState, self: Enemy, dirs: Dir[]): Pos | null {
  const spots: Pos[] = [];
  for (const d of dirs) {
    const x = self.x + d.x;
    const y = self.y + d.y;
    if (!blocked(state, self, x, y)) spots.push({ x, y });
  }
  if (!spots.length) return null;
  spots.sort((a, b) => chebyshev(b, state.hero) - chebyshev(a, state.hero));
  return spots[0]!;
}

function los(
  state: CombatState,
  from: Pos,
  to: Pos,
  maxDist: number,
  diagonal: boolean,
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  const ortho = dx === 0 || dy === 0;
  const diag = adx === ady;
  if (ortho) {
    /* ok */
  } else if (diagonal && diag) {
    /* ok */
  } else return false;
  const dist = Math.max(adx, ady);
  if (dist < 1 || dist > maxDist) return false;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  for (let i = 1; i < dist; i++) {
    const x = from.x + sx * i;
    const y = from.y + sy * i;
    if (isPillar(state, x, y)) return false;
    if (enemyAt(state, x, y)) return false;
    if (state.hero.x === x && state.hero.y === y) return false;
  }
  return true;
}

function lineSquares(from: Pos, to: Pos): Pos[] {
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  const squares: Pos[] = [];
  let x = from.x + dx;
  let y = from.y + dy;
  for (let i = 0; i < 12; i++) {
    squares.push({ x, y });
    if (x === to.x && y === to.y) break;
    x += dx;
    y += dy;
  }
  return squares;
}

function rowSquares(state: CombatState, y: number, skip: Pos): Pos[] {
  const squares: Pos[] = [];
  for (let x = 0; x < state.width; x++) {
    if (x === skip.x && y === skip.y) continue;
    if (tileAt(state, x, y) === "pillar") continue;
    squares.push({ x, y });
  }
  return squares;
}

function colSquares(state: CombatState, x: number, skip: Pos): Pos[] {
  const squares: Pos[] = [];
  for (let y = 0; y < state.height; y++) {
    if (x === skip.x && y === skip.y) continue;
    if (tileAt(state, x, y) === "pillar") continue;
    squares.push({ x, y });
  }
  return squares;
}

function orthoAround(state: CombatState, p: Pos): Pos[] {
  return ORTHO.map((d) => ({ x: p.x + d.x, y: p.y + d.y })).filter((s) => inBounds(state, s.x, s.y));
}

function aroundHero(state: CombatState): Pos[] {
  const h = state.hero;
  const squares = [{ x: h.x, y: h.y }, ...orthoAround(state, h)];
  const uniq = new Map<string, Pos>();
  for (const s of squares) uniq.set(`${s.x},${s.y}`, s);
  return [...uniq.values()];
}

export function decideIntent(enemy: Enemy, state: CombatState): Intent {
  if (enemy.script && enemy.script.length > 0) {
    const i = Math.min(Math.max(state.turn - 1, 0), enemy.script.length - 1);
    return structuredClone(enemy.script[i]!);
  }
  const hero = state.hero;
  const dmg = powerOf(enemy);
  switch (enemy.kind) {
    case "goblin": {
      if (chebyshev(enemy, hero) === 1) {
        return { type: "attack", squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Morso" };
      }
      const to = bfsToward(state, enemy, hero, 1, ORTHO);
      if (!to) return { type: "wait", label: "Bloccato" };
      if (chebyshev(to, hero) === 1) {
        return { type: "moveAttack", to, squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Assalto" };
      }
      return { type: "move", to, label: "Avanza" };
    }
    case "lancer": {
      if (los(state, enemy, hero, 4, false)) {
        return {
          type: "attack",
          squares: lineSquares(enemy, hero),
          damage: dmg,
          label: "Affondo",
        };
      }
      const toward = bfsToward(state, enemy, hero, 1, ORTHO);
      if (!toward) return { type: "wait", label: "Bloccato" };
      return { type: "move", to: toward, label: "Allinea la lancia" };
    }
    case "gargoyle": {
      if (enemy.phase % 2 === 0) {
        return { type: "guard", shield: 3, stone: true, label: "Pietrifica" };
      }
      return { type: "attack", squares: orthoAround(state, enemy), damage: dmg, label: "Spazzata" };
    }
    case "cultist": {
      if (!enemy.summoned && state.turn >= 2) {
        const at = nearestEmpty(state, enemy, ORTHO);
        if (at) {
          return { type: "summon", kind: "lancer", at, hp: 3, name: "Scheletro evocato", label: "Evoca" };
        }
      }
      if (los(state, enemy, hero, 4, true)) {
        return { type: "attack", squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Fulmine" };
      }
      const to = bfsToward(state, enemy, hero, 1, ORTHO);
      if (!to) return { type: "wait", label: "Incanta" };
      return { type: "move", to, label: "Cerca linea" };
    }
    case "knight": {
      if (chebyshev(enemy, hero) === 1) {
        return { type: "attack", squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Fendente pesante" };
      }
      const to = bfsToward(state, enemy, hero, 2, ORTHO);
      if (!to) return { type: "wait", label: "Bloccato" };
      if (chebyshev(to, hero) === 1) {
        return {
          type: "moveAttack",
          to,
          squares: [{ x: hero.x, y: hero.y }],
          damage: dmg,
          label: "Carica",
        };
      }
      return { type: "move", to, label: "Avanza" };
    }
    case "mimic": {
      const open = enemy.revealed || state.relics.includes("lantern");
      if (!open && chebyshev(enemy, hero) > 1) {
        return { type: "wait", label: "Forziere" };
      }
      if (chebyshev(enemy, hero) === 1) {
        return { type: "attack", squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Morso del forziere" };
      }
      const to = bfsToward(state, enemy, hero, 1, ORTHO);
      if (!to) return { type: "wait", label: "Aperto" };
      if (chebyshev(to, hero) === 1) {
        return { type: "moveAttack", to, squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Balzo" };
      }
      return { type: "move", to, label: "Striscia" };
    }
    case "brazier":
      return { type: "pulse", squares: orthoAround(state, enemy), damage: dmg, label: "Vampata" };
    case "warden": {
      const low = enemy.hp <= Math.ceil(enemy.maxHp / 2);
      const beat = (state.turn - 1) % 3;
      const bonus = low ? 1 : 0;
      if (beat === 0) {
        return {
          type: "attack",
          squares: rowSquares(state, enemy.y, enemy),
          damage: dmg + bonus,
          label: "Spazzata di rango",
        };
      }
      if (beat === 1) {
        return {
          type: "attack",
          squares: colSquares(state, enemy.x, enemy),
          damage: dmg + bonus,
          label: "Spazzata di colonna",
        };
      }
      const to = bfsToward(state, enemy, hero, 1, ORTHO) ?? { x: enemy.x, y: enemy.y };
      return {
        type: "moveAttack",
        to,
        squares: orthoAround(state, to),
        damage: dmg + 1 + bonus,
        label: "Martello",
      };
    }
    case "sentinel": {
      const beat = (state.turn - 1) % 3;
      if (beat === 2) {
        return { type: "attack", squares: aroundHero(state), damage: dmg, label: "Raffica" };
      }
      if (los(state, enemy, hero, 6, true)) {
        return { type: "attack", squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Tiro" };
      }
      const to = bfsToward(state, enemy, hero, 1, ORTHO);
      if (!to) return { type: "wait", label: "Mira" };
      return { type: "move", to, label: "Cerca linea" };
    }
    case "lichking": {
      const ratio = enemy.hp / enemy.maxHp;
      if (ratio > 0.6) {
        if (chebyshev(enemy, hero) === 1) {
          return { type: "attack", squares: [{ x: hero.x, y: hero.y }], damage: dmg, label: "Tocco del re" };
        }
        const to = bfsToward(state, enemy, hero, 1, ALL8);
        if (to && chebyshev(to, hero) === 1) {
          return {
            type: "moveAttack",
            to,
            squares: [{ x: hero.x, y: hero.y }],
            damage: dmg,
            label: "Passo del re",
          };
        }
        if (to) return { type: "move", to, label: "Avanza" };
        return { type: "wait", label: "Attende" };
      }
      const cross = [...rowSquares(state, enemy.y, enemy), ...colSquares(state, enemy.x, enemy)];
      const uniq = new Map<string, Pos>();
      for (const s of cross) uniq.set(`${s.x},${s.y}`, s);
      if (ratio > 0.3) {
        if (!enemy.summoned) {
          const at = nearestEmpty(state, enemy, ORTHO);
          if (at) return { type: "summon", kind: "goblin", at, hp: 3, name: "Goblin della cripta", label: "Chiama" };
        }
        return { type: "attack", squares: [...uniq.values()], damage: dmg, label: "Croce reale" };
      }
      for (const d of ALL8) {
        const x = enemy.x + d.x;
        const y = enemy.y + d.y;
        if (inBounds(state, x, y)) uniq.set(`${x},${y}`, { x, y });
      }
      return { type: "attack", squares: [...uniq.values()], damage: dmg + 1, label: "Corona spezzata" };
    }
    default:
      return { type: "wait", label: enemyInfo(enemy.kind).name };
  }
}

export function refreshIntents(state: CombatState): void {
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.kind === "mimic" && (state.relics.includes("lantern") || chebyshev(enemy, state.hero) === 1)) {
      enemy.revealed = true;
    }
    enemy.intent = decideIntent(enemy, state);
  }
}

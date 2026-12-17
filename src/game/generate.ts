import { ACTS, CARD_POOL, CLASSES, HAND_LIMIT, bastionGain, classInfo, enemyInfo, starterKinds } from "./catalog.ts";
import { startCombat } from "./combat.ts";
import { cellsAlong, enemyAt, tileAt } from "./geom.ts";
import { threatMap } from "./intents.ts";
import { isSelfCast, legalTargets } from "./moves.ts";
import { pick, rngNext, uid } from "./rng.ts";
import type { Card, ClassId, CombatState, Enemy, EnemyKind, Pos, RelicId, RunNode, RunState } from "./types.ts";

const NODE_NAMES: Record<number, { combat: string[]; elite: string; shop: string; event: string; boss: string }> = {
  1: {
    combat: ["Soglia bagnata", "Corte allagata", "Portico spezzato"],
    elite: "Élite del portico",
    shop: "Banco del cortile",
    event: "Altare sommerso",
    boss: "Custode del Cortile",
  },
  2: {
    combat: ["Prima rampa", "Feritoia", "Pianerottolo"],
    elite: "Guardia della scala",
    shop: "Mercante della torre",
    event: "Incudine fredda",
    boss: "Sentinella della Torre",
  },
  3: {
    combat: ["Navata", "Ossario", "Ultimo gradino"],
    elite: "Campione della cripta",
    shop: "Reliquiario",
    event: "Sarcofago aperto",
    boss: "Re Senza Corona",
  },
};

function blankTiles(w: number, h: number): CombatState["tiles"] {
  return Array.from({ length: w * h }, () => "floor" as const);
}

function setTile(tiles: CombatState["tiles"], w: number, x: number, y: number, kind: CombatState["tiles"][number]) {
  tiles[y * w + x] = kind;
}

export function makeStarterDeck(classId: ClassId): Card[] {
  return starterKinds(classId).map((kind) => ({ uid: uid(kind), kind, seals: [] }));
}

export function createRun(classId: ClassId, seed: number): RunState {
  const info = classInfo(classId);
  let rng = seed >>> 0 || 1;
  const acts = ACTS.map((act, index) => {
    const names = NODE_NAMES[index + 1]!;
    const roll = rngNext(rng);
    rng = roll.a;
    const midIsShop = roll.n < 0.5;
    const nodes: RunNode[] = [
      { kind: "combat", name: names.combat[0]!, blurb: "Uno scontro breve.", roomSeed: (seed + index * 97 + 1) >>> 0, variant: 0 },
      { kind: "combat", name: names.combat[1]!, blurb: "La stanza si stringe.", roomSeed: (seed + index * 97 + 2) >>> 0, variant: 0 },
      midIsShop
        ? { kind: "shop", name: names.shop, blurb: "Oro in cambio di carte, sigilli o fiato.", roomSeed: 0, variant: 0 }
        : { kind: "event", name: names.event, blurb: "Qualcosa aspetta, e non è un nemico.", roomSeed: 0, variant: (seed + index) % 4 },
      { kind: "elite", name: names.elite, blurb: "Più armature, intenzioni più lunghe.", roomSeed: (seed + index * 97 + 4) >>> 0, variant: 0 },
      { kind: "combat", name: names.combat[2]!, blurb: "L'ultima stanza prima del custode.", roomSeed: (seed + index * 97 + 5) >>> 0, variant: 0 },
      { kind: "boss", name: names.boss, blurb: act.epithet, roomSeed: (seed + index * 97 + 6) >>> 0, variant: 0 },
    ];
    return { name: act.name, epithet: act.epithet, nodes };
  });
  return {
    seed,
    rng,
    classId,
    hp: info.maxHp,
    maxHp: info.maxHp,
    baseShield: info.baseShield,
    gold: 0,
    deck: makeStarterDeck(classId),
    relics: [],
    act: 1,
    node: 0,
    acts,
    kills: 0,
    roomsCleared: 0,
  };
}

function poolFor(act: number): EnemyKind[] {
  const base: EnemyKind[] = ["goblin", "goblin", "lancer", "brazier", "mimic"];
  if (act >= 2) base.push("gargoyle", "cultist", "lancer");
  if (act >= 3) base.push("knight", "gargoyle", "cultist");
  return base;
}

function bossKind(act: number): EnemyKind {
  if (act === 1) return "warden";
  if (act === 2) return "sentinel";
  return "lichking";
}

function placePillars(tiles: CombatState["tiles"], w: number, h: number, count: number, hero: Pos, rng: number): number {
  let guard = 0;
  let placed = 0;
  while (placed < count && guard < 40) {
    guard += 1;
    const rx = rngNext(rng);
    rng = rx.a;
    const ry = rngNext(rng);
    rng = ry.a;
    const x = Math.floor(rx.n * w);
    const y = Math.floor(ry.n * h);
    if ((x === hero.x && y === hero.y) || y === 0 || y === h - 1) continue;
    if (tiles[y * w + x] !== "floor") continue;
    setTile(tiles, w, x, y, "pillar");
    placed += 1;
  }
  return rng;
}

function freeSpots(tiles: CombatState["tiles"], w: number, h: number, taken: Pos[]): Pos[] {
  const out: Pos[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (tiles[y * w + x] !== "floor") continue;
      if (taken.some((t) => t.x === x && t.y === y)) continue;
      out.push({ x, y });
    }
  }
  return out;
}

function buildEnemies(act: number, tier: "combat" | "elite" | "boss", w: number, h: number, tiles: CombatState["tiles"], hero: Pos, rng: number): { enemies: Enemy[]; rng: number } {
  const taken: Pos[] = [hero];
  const enemies: Enemy[] = [];
  const add = (kind: EnemyKind, pos: Pos, hpBonus: number) => {
    const info = enemyInfo(kind);
    const hp = info.hp + hpBonus;
    enemies.push({
      id: uid(kind),
      kind,
      name: info.name,
      x: pos.x,
      y: pos.y,
      hp,
      maxHp: hp,
      shield: 0,
      armor: info.armor,
      revealed: kind !== "mimic",
      phase: 0,
      summoned: false,
      intent: null,
    });
    taken.push(pos);
  };

  if (tier === "boss") {
    const spots = freeSpots(tiles, w, h, taken).filter((p) => p.y <= 1 && Math.abs(p.x - hero.x) <= 2);
    const choice = spots.length ? pick(spots, rng) : { item: { x: Math.floor(w / 2), y: 0 }, seed: rng };
    rng = choice.seed;
    add(bossKind(act), choice.item, 0);
    if (act >= 2) {
      const rest = freeSpots(tiles, w, h, taken).filter((p) => p.y < h - 2 && Math.max(Math.abs(p.x - hero.x), Math.abs(p.y - hero.y)) > 1);
      if (rest.length) {
        const g = pick(rest, rng);
        rng = g.seed;
        add("goblin", g.item, act - 1);
      }
    }
    return { enemies, rng };
  }

  const count = tier === "elite" ? 2 + act : act === 3 ? 3 : 2;
  const kinds: EnemyKind[] = [];
  if (tier === "elite") kinds.push(act >= 3 ? "knight" : act >= 2 ? "gargoyle" : "lancer");
  let guard = 0;
  while (kinds.length < count && guard < 20) {
    guard += 1;
    const rolled = pick(poolFor(act), rng);
    rng = rolled.seed;
    kinds.push(rolled.item);
  }
  for (const kind of kinds) {
    let spots = freeSpots(tiles, w, h, taken).filter((p) => {
      const dist = Math.max(Math.abs(p.x - hero.x), Math.abs(p.y - hero.y));
      if (dist <= 1) return false;
      if (kind === "lancer" && (p.x === hero.x || p.y === hero.y)) return false;
      return true;
    });
    if (!spots.length) spots = freeSpots(tiles, w, h, taken).filter((p) => !(p.x === hero.x && p.y === hero.y));
    if (!spots.length) break;
    const choice = pick(spots, rng);
    rng = choice.seed;
    add(kind, choice.item, (act - 1) + (tier === "elite" ? 1 : 0));
  }
  return { enemies, rng };
}

/** Il primo turno non è una morte certa: restare è sopravvivibile, oppure esiste una carta che ti porta al sicuro o copre. */
export function openingIsFair(state: CombatState): boolean {
  const threats = threatMap(state);
  const pool = state.hero.hp + state.hero.shield;
  const stay = threats[`${state.hero.x},${state.hero.y}`] ?? 0;
  if (stay < pool && state.enemies.length > 0 && state.hero.hp > 0) return true;
  for (const card of state.hand) {
    if (isSelfCast(card)) {
      const gain = bastionGain(card, state.hero.classId) + 2;
      if (stay < state.hero.hp + state.hero.shield + gain) return true;
    }
    for (const target of legalTargets(state, card)) {
      const dest = target.mode === "strike" ? { x: state.hero.x, y: state.hero.y } : { x: target.x, y: target.y };
      let haz = 0;
      if (target.mode !== "strike") {
        const cells = target.mode === "leap" ? [dest] : cellsAlong({ x: state.hero.x, y: state.hero.y }, dest);
        for (const cell of cells) {
          if (tileAt(state, cell.x, cell.y) === "brazier") haz += 2;
        }
      }
      let danger = (threats[`${dest.x},${dest.y}`] ?? 0) + haz;
      if (target.enemyId) {
        const foe = state.enemies.find((e) => e.id === target.enemyId);
        if (foe && target.damage - foe.armor >= foe.hp + foe.shield) {
          const alone = intentThreat(state, foe.id);
          danger = Math.max(0, danger - (alone[`${dest.x},${dest.y}`] ?? 0));
        }
      }
      if (danger < pool) return true;
    }
  }
  return false;
}

function intentThreat(state: CombatState, id: string): Record<string, number> {
  const map: Record<string, number> = {};
  const enemy = state.enemies.find((e) => e.id === id);
  if (!enemy?.intent) return map;
  const intent = enemy.intent;
  const dmg = intent.type === "attack" || intent.type === "moveAttack" || intent.type === "pulse" ? intent.damage : 0;
  if (!dmg) return map;
  const squares = intent.type === "attack" || intent.type === "moveAttack" || intent.type === "pulse" ? intent.squares : [];
  for (const s of squares) map[`${s.x},${s.y}`] = dmg;
  return map;
}

export function generateCombat(run: RunState, tier: "combat" | "elite" | "boss", roomSeed: number, title: string): CombatState {
  const info = CLASSES.find((c) => c.id === run.classId)!;
  let seed = roomSeed >>> 0 || 1;
  for (let attempt = 0; attempt < 48; attempt++) {
    const w = tier === "boss" ? 6 : 5;
    const h = w;
    const tiles = blankTiles(w, h);
    const heroPos = { x: Math.floor(w / 2), y: h - 1 };
    seed = placePillars(tiles, w, h, tier === "boss" ? 2 : 1 + Math.min(2, attempt % 3), heroPos, seed);
    const built = buildEnemies(run.act, tier, w, h, tiles, heroPos, seed);
    seed = built.rng;
    if (built.enemies.length === 0) continue;
    if (built.enemies.some((e) => enemyAt({ enemies: built.enemies } as CombatState, e.x, e.y)?.id !== e.id)) continue;
    const combat = startCombat({
      mode: "run",
      title,
      width: w,
      height: h,
      tiles,
      hero: {
        x: heroPos.x,
        y: heroPos.y,
        facing: { x: 0, y: -1 },
        hp: run.hp,
        maxHp: run.maxHp,
        shield: run.baseShield,
        baseShield: run.baseShield,
        classId: run.classId,
      },
      enemies: built.enemies,
      deck: run.deck.map((c) => ({ ...c, seals: c.seals.slice() })),
      handLimit: run.relics.includes("lantern") ? HAND_LIMIT + 1 : HAND_LIMIT,
      relics: run.relics.slice() as RelicId[],
      goal: { type: "clear" },
      fixedDeck: false,
      rng: seed,
      hint: info.perk,
    });
    if (openingIsFair(combat)) return combat;
    const step = rngNext(seed);
    seed = step.a;
  }
  return fallbackRoom(run, tier, title);
}

function fallbackRoom(run: RunState, tier: "combat" | "elite" | "boss", title: string): CombatState {
  const w = tier === "boss" ? 6 : 5;
  const h = w;
  const tiles = blankTiles(w, h);
  const hero = { x: Math.floor(w / 2), y: h - 1 };
  setTile(tiles, w, 1, 2, "pillar");
  const kind = tier === "boss" ? bossKind(run.act) : "goblin";
  const info = enemyInfo(kind);
  const enemy: Enemy = {
    id: "fallback",
    kind,
    name: info.name,
    x: w - 1,
    y: 1,
    hp: info.hp,
    maxHp: info.hp,
    shield: 0,
    armor: info.armor,
    revealed: true,
    phase: 0,
    summoned: false,
    intent: null,
  };
  return startCombat({
    mode: "run",
    title,
    width: w,
    height: h,
    tiles,
    hero: {
      ...hero,
      facing: { x: 0, y: -1 },
      hp: run.hp,
      maxHp: run.maxHp,
      shield: run.baseShield,
      baseShield: run.baseShield,
      classId: run.classId,
    },
    enemies: [enemy],
    deck: run.deck.map((c) => ({ ...c, seals: c.seals.slice() })),
    handLimit: HAND_LIMIT,
    relics: run.relics.slice(),
    goal: { type: "clear" },
    fixedDeck: false,
    rng: 99,
    hint: "Stanza di riserva: una minaccia sola, colonna libera.",
  });
}

export function randomCard(seed: number, classId: ClassId): { card: Card; seed: number } {
  const bias = classId === "siege" ? (["rook", "slash", "queen"] as const) : classId === "arcane" ? (["bishop", "arcane", "queen"] as const) : CARD_POOL;
  const pool = [...CARD_POOL, ...bias];
  const rolled = pick(pool, seed);
  return { card: { uid: uid(rolled.item), kind: rolled.item, seals: [] }, seed: rolled.seed };
}

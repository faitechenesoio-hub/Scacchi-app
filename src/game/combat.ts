import { PIECE_NAME, bastionGain, isDefensive, strikeDamage } from "./catalog.ts";
import {
  cellsAlong,
  enemyAt,
  inBounds,
  sign,
  standable,
  tileAt,
} from "./geom.ts";
import { initiative, refreshIntents } from "./intents.ts";
import { isSelfCast, legalTargets } from "./moves.ts";
import { shuffle } from "./rng.ts";
import type { Card, CombatState, Enemy, EnemyKind, Pos } from "./types.ts";

/**
 * Regole chiuse del turno.
 *
 * 1. Inizio turno: lo scudo torna al valore base (quel che avanzava si perde),
 *    si pesca fino al limite della mano, si bloccano le intenzioni nemiche.
 * 2. Fase giocatore: si possono giocare più carte. Il danno di una carta usa
 *    il combo delle carte GIA' giocate (non di se stessa).
 * 3. Cattura: se il colpo uccide, l'eroe occupa la casella (Torre/Alfiere/Regina/
 *    Cavallo/Re/Pedone). Se non uccide, i pezzi che scivolano si fermano sulla
 *    casella vuota precedente; Cavallo, Re e Pedone restano dov'erano.
 *    Fendente e Raggio non spostano mai.
 * 4. Armatura: si sottrae prima del danno. Pietrifica (guardia di pietra) azzera
 *    il colpo finché quell'intenzione è mostrata.
 * 5. Scudo dell'eroe assorbe prima dei punti vita. A fine turno, se l'ultima
 *    carta era difensiva, +2 scudo PRIMA che i nemici agiscano.
 * 6. I nemici eseguono l'intenzione già dichiarata, in ordine di iniziativa.
 * 7. Undo ripristina uno scatto di questo turno, prima di passare.
 */

function clone<T>(v: T): T {
  return structuredClone(v);
}

function pushFeed(state: CombatState, line: string) {
  state.feed = [...state.feed, line].slice(-8);
}

export function living(state: CombatState): Enemy[] {
  return state.enemies.filter((e) => e.hp > 0);
}

function snapshot(state: CombatState): CombatState {
  const copy = clone(state);
  copy.undo = [];
  return copy;
}

function drawOne(state: CombatState): boolean {
  if (state.draw.length === 0) {
    if (state.discard.length === 0) return false;
    if (state.fixedDeck) {
      state.draw = state.discard.slice();
    } else {
      const sh = shuffle(state.discard, state.rng);
      state.draw = sh.items;
      state.rng = sh.seed;
    }
    state.discard = [];
  }
  const card = state.draw.shift();
  if (!card) return false;
  state.hand.push(card);
  return true;
}

function drawUpTo(state: CombatState) {
  let guard = 0;
  while (state.hand.length < state.handLimit && guard < 20) {
    if (!drawOne(state)) break;
    guard += 1;
  }
}

export function beginTurn(state: CombatState): CombatState {
  const next = clone(state);
  next.turn += 1;
  next.playsThisTurn = 0;
  next.lastCard = null;
  next.hitIds = [];
  next.multiAwarded = false;
  next.undo = [];
  next.hero.shield = next.hero.baseShield;
  drawUpTo(next);
  refreshIntents(next);
  if (next.goal.type !== "survive" && next.maxTurns && next.turn > next.maxTurns && next.phase === "player") {
    next.phase = "lost";
    next.loss = "Turni esauriti.";
  }
  return next;
}

function hurtHero(state: CombatState, amount: number, source: string): number {
  if (amount <= 0 || state.hero.hp <= 0) return 0;
  let rest = amount;
  const absorbed = Math.min(state.hero.shield, rest);
  state.hero.shield -= absorbed;
  rest -= absorbed;
  const toHp = Math.min(state.hero.hp, rest);
  state.hero.hp -= toHp;
  const bits = [];
  if (absorbed) bits.push(`${absorbed} sullo scudo`);
  if (toHp) bits.push(`${toHp} ai punti vita`);
  pushFeed(state, bits.length ? `${source}: ${bits.join(", ")}.` : `${source} non passa.`);
  return absorbed + toHp;
}

function healHero(state: CombatState, amount: number) {
  if (amount <= 0 || state.hero.hp <= 0) return;
  const before = state.hero.hp;
  state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + amount);
  const got = state.hero.hp - before;
  if (got > 0) pushFeed(state, `Recuperi ${got} punti vita.`);
}

/** Danno che supera l'armatura (la pietra conta come armatura infinita). Ritorna quanto è passato. */
function damageEnemy(state: CombatState, enemy: Enemy, raw: number): number {
  const stone = enemy.intent?.type === "guard" && enemy.intent.stone;
  const armor = stone ? 999 : enemy.armor;
  const passed = Math.max(0, raw - armor);
  if (passed <= 0) {
    pushFeed(state, stone ? "La pietra assorbe il colpo." : `${enemy.name}: l'armatura tiene.`);
    return 0;
  }
  let rest = passed;
  const absorbed = Math.min(enemy.shield, rest);
  enemy.shield -= absorbed;
  rest -= absorbed;
  enemy.hp -= rest;
  enemy.revealed = true;
  return passed;
}

function brazierBurn(state: CombatState, enemy: Enemy) {
  if (tileAt(state, enemy.x, enemy.y) !== "brazier") return;
  enemy.hp -= 2;
  pushFeed(state, `${enemy.name} brucia sul braciere (2).`);
}

function removeDead(state: CombatState) {
  const dead = state.enemies.filter((e) => e.hp <= 0);
  if (dead.length) {
    for (const e of dead) pushFeed(state, `${e.name} cade.`);
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    state.slain += dead.length;
  }
  return dead.length;
}

function noteHit(state: CombatState, id: string) {
  if (!state.hitIds.includes(id)) state.hitIds.push(id);
  if (state.hitIds.length >= 2 && !state.multiAwarded) {
    state.multiAwarded = true;
    state.hero.shield += 1;
    pushFeed(state, "Due bersagli: +1 scudo.");
  }
}

function updateFacing(state: CombatState, from: Pos, to: Pos, mode: string) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (mode === "leap") {
    if (Math.abs(dx) > Math.abs(dy)) state.hero.facing = { x: sign(dx), y: 0 };
    else if (dy !== 0) state.hero.facing = { x: 0, y: sign(dy) };
    return;
  }
  if (dx !== 0 && dy !== 0) return;
  if (dx !== 0) state.hero.facing = { x: sign(dx), y: 0 };
  else if (dy !== 0) state.hero.facing = { x: 0, y: sign(dy) };
}

function hazards(state: CombatState, from: Pos, to: Pos) {
  if (from.x === to.x && from.y === to.y) {
    if (tileAt(state, to.x, to.y) === "brazier") hurtHero(state, 2, "Braciere");
    return;
  }
  for (const cell of cellsAlong(from, to)) {
    if (!inBounds(state, cell.x, cell.y)) continue;
    if (tileAt(state, cell.x, cell.y) === "brazier") hurtHero(state, 2, "Braciere");
  }
}

function tryPush(state: CombatState, enemy: Enemy, dir: Pos): boolean {
  const nx = enemy.x + dir.x;
  const ny = enemy.y + dir.y;
  if (!standable(state, nx, ny)) return false;
  if (enemyAt(state, nx, ny)) return false;
  if (state.hero.x === nx && state.hero.y === ny) return false;
  enemy.x = nx;
  enemy.y = ny;
  pushFeed(state, `${enemy.name} arretra.`);
  brazierBurn(state, enemy);
  return true;
}

function checkWin(state: CombatState) {
  if (state.phase !== "player" || state.hero.hp <= 0) return;
  const goal = state.goal;
  if (goal.type === "clear" && living(state).length === 0) {
    state.phase = "won";
    pushFeed(state, "Stanza pulita.");
  } else if (goal.type === "kill" && !living(state).some((e) => e.id === goal.id)) {
    state.phase = "won";
    pushFeed(state, "Bersaglio abbattuto.");
  } else if (goal.type === "reach" && state.hero.x === goal.x && state.hero.y === goal.y) {
    state.phase = "won";
    pushFeed(state, "Portale raggiunto.");
  }
  if (state.phase === "player" && state.maxPlays && state.playsTotal > state.maxPlays) {
    state.phase = "lost";
    state.loss = "Hai giocato troppe carte.";
  }
}

function findCard(state: CombatState, uid: string): Card | undefined {
  return state.hand.find((c) => c.uid === uid);
}

export function applyCard(state: CombatState, cardUid: string, at?: Pos): CombatState {
  if (state.phase !== "player" || state.hero.hp <= 0) return state;
  const card = findCard(state, cardUid);
  if (!card) return state;

  if (isSelfCast(card)) {
    const next = clone(state);
    next.undo = [...state.undo, snapshot(state)];
    const idx = next.hand.findIndex((c) => c.uid === card.uid);
    const [played] = next.hand.splice(idx, 1);
    next.discard.push(played!);
    const gain = bastionGain(played!, next.hero.classId);
    next.hero.shield += gain;
    next.playsThisTurn += 1;
    next.playsTotal += 1;
    next.lastCard = played!;
    pushFeed(next, `${PIECE_NAME.bastion}: +${gain} scudo.`);
    if (played!.seals.includes("draw")) {
      if (drawOne(next)) pushFeed(next, "Peschi 1 carta.");
    }
    checkWin(next);
    return next;
  }

  if (!at) return state;
  const targets = legalTargets(state, card);
  const target = targets.find((t) => t.x === at.x && t.y === at.y);
  if (!target) return state;

  const next = clone(state);
  next.undo = [...state.undo, snapshot(state)];
  const idx = next.hand.findIndex((c) => c.uid === card.uid);
  const [played] = next.hand.splice(idx, 1);
  next.discard.push(played!);
  const from = { x: next.hero.x, y: next.hero.y };
  let killed = false;

  const strike = () => {
    const foe = next.enemies.find((e) => e.id === target.enemyId && e.hp > 0);
    if (!foe) return { killed: false, vacated: false, origin: from };
    const origin = { x: foe.x, y: foe.y };
    const raw = strikeDamage(played!, {
      classId: next.hero.classId,
      relics: next.relics,
      playsBefore: next.playsThisTurn,
    });
    const dealt = damageEnemy(next, foe, raw);
    if (dealt > 0) {
      pushFeed(next, `${PIECE_NAME[played!.kind]} colpisce ${foe.name} (${dealt}).`);
      noteHit(next, foe.id);
    }
    if (foe.hp <= 0) {
      if (played!.seals.includes("healOnKill")) healHero(next, 1);
      killed = true;
      removeDead(next);
      return { killed: true, vacated: true, origin };
    }
    if (dealt > 0 && played!.seals.includes("push")) {
      const dir = { x: sign(origin.x - from.x), y: sign(origin.y - from.y) };
      if (dir.x !== 0 || dir.y !== 0) tryPush(next, foe, dir);
      if (foe.hp <= 0) {
        if (played!.seals.includes("healOnKill")) healHero(next, 1);
        killed = true;
        removeDead(next);
        return { killed: true, vacated: true, origin };
      }
      const stillThere = foe.x === origin.x && foe.y === origin.y;
      return { killed: false, vacated: !stillThere, origin };
    }
    return { killed: false, vacated: false, origin };
  };

  if (target.enemyId && (target.mode === "slide" || target.mode === "leap" || target.mode === "step" || target.mode === "strike")) {
    const result = strike();
    const lands =
      (target.mode === "slide" || target.mode === "leap" || target.mode === "step") &&
      result.vacated;
    if (lands) {
      next.hero.x = result.origin.x;
      next.hero.y = result.origin.y;
      updateFacing(next, from, result.origin, target.mode);
      if (target.mode === "leap") {
        if (tileAt(next, result.origin.x, result.origin.y) === "brazier") hurtHero(next, 2, "Braciere");
      } else {
        hazards(next, from, result.origin);
      }
    } else if (target.mode === "slide") {
      const path = cellsAlong(from, { x: target.x, y: target.y });
      const stop = path.length >= 2 ? path[path.length - 2]! : from;
      if (stop.x !== from.x || stop.y !== from.y) {
        next.hero.x = stop.x;
        next.hero.y = stop.y;
        updateFacing(next, from, stop, target.mode);
        hazards(next, from, stop);
      }
    }
  } else {
    next.hero.x = target.x;
    next.hero.y = target.y;
    updateFacing(next, from, target, target.mode);
    if (target.mode === "leap") {
      if (tileAt(next, target.x, target.y) === "brazier") hurtHero(next, 2, "Braciere");
    } else {
      hazards(next, from, target);
    }
    pushFeed(next, `${PIECE_NAME[played!.kind]} si sposta.`);
  }

  if (played!.seals.includes("shield")) next.hero.shield += 2;
  if (played!.seals.includes("draw")) {
    if (drawOne(next)) pushFeed(next, "Peschi 1 carta.");
  }
  if (played!.kind === "knight" && killed && next.relics.includes("knightVeil")) {
    if (drawOne(next)) pushFeed(next, "Il Velo pesca 1 carta.");
  }

  next.playsThisTurn += 1;
  next.playsTotal += 1;
  next.lastCard = played!;
  if (next.hero.hp <= 0) {
    next.hero.hp = 0;
    pushFeed(next, "Cadi. Puoi ancora annullare.");
  }
  checkWin(next);
  return next;
}

export function undo(state: CombatState): CombatState {
  if (state.undo.length === 0 || state.phase === "won") return state;
  const prev = state.undo[state.undo.length - 1]!;
  const restored = clone(prev);
  restored.undo = state.undo.slice(0, -1);
  pushFeed(restored, "Mossa annullata.");
  return restored;
}

function spawnSummon(state: CombatState, kind: EnemyKind, at: Pos, hp: number, name: string) {
  if (!standable(state, at.x, at.y) || enemyAt(state, at.x, at.y)) return;
  if (state.hero.x === at.x && state.hero.y === at.y) return;
  const infoName = name;
  state.enemies.push({
    id: `sum-${state.turn}-${at.x}-${at.y}-${state.enemies.length}`,
    kind,
    name: infoName,
    x: at.x,
    y: at.y,
    hp,
    maxHp: hp,
    shield: 0,
    armor: kind === "lancer" ? 0 : 0,
    revealed: true,
    phase: 0,
    summoned: false,
    intent: null,
  });
  pushFeed(state, `${infoName} entra in campo.`);
}

function executeOne(state: CombatState, enemy: Enemy) {
  const intent = enemy.intent;
  if (!intent || enemy.hp <= 0) return;
  const live = () => state.enemies.find((e) => e.id === enemy.id && e.hp > 0);
  const self = live();
  if (!self) return;

  if (intent.type === "guard") {
    self.shield += intent.shield;
    self.phase += 1;
    pushFeed(state, intent.shield > 0 ? `${self.name} si copre (+${intent.shield}).` : `${self.name}: ${intent.label}.`);
    return;
  }
  if (intent.type === "wait") {
    if (self.kind === "gargoyle") self.phase += 1;
    pushFeed(state, `${self.name}: ${intent.label}.`);
    return;
  }
  if (intent.type === "move" || intent.type === "moveAttack") {
    const to = intent.to;
    if (standable(state, to.x, to.y) && !enemyAt(state, to.x, to.y) && !(state.hero.x === to.x && state.hero.y === to.y)) {
      self.x = to.x;
      self.y = to.y;
    }
  }
  if (intent.type === "attack" || intent.type === "moveAttack" || intent.type === "pulse") {
    const onHero = intent.squares.some((s) => s.x === state.hero.x && s.y === state.hero.y);
    if (onHero) hurtHero(state, intent.damage, `${self.name} · ${intent.label}`);
    else pushFeed(state, `${self.name}: ${intent.label} a vuoto.`);
  }
  if (intent.type === "summon") {
    self.summoned = true;
    spawnSummon(state, intent.kind, intent.at, intent.hp, intent.name ?? "Evocato");
  }
  if (self.kind === "gargoyle") self.phase += 1;
}

export function passTurn(state: CombatState): CombatState {
  if (state.phase !== "player") return state;
  const next = clone(state);
  next.undo = [];
  if (next.hero.hp <= 0) {
    next.phase = "lost";
    next.loss = "I punti vita sono a zero.";
    return next;
  }
  if (next.lastCard && isDefensive(next.lastCard)) {
    next.hero.shield += 2;
    pushFeed(next, "Chiusura difensiva: +2 scudo.");
  }
  const order = living(next).sort(
    (a, b) => initiative(a.kind) - initiative(b.kind) || a.id.localeCompare(b.id),
  );
  for (const enemy of order) {
    if (next.hero.hp <= 0) break;
    executeOne(next, enemy);
  }
  if (next.hero.hp <= 0) {
    next.hero.hp = 0;
    next.phase = "lost";
    next.loss = "I punti vita sono a zero.";
    return next;
  }
  next.phasesSurvived += 1;
  if (next.goal.type === "survive" && next.phasesSurvived >= next.goal.turns) {
    next.phase = "won";
    pushFeed(next, "Hai retto il turno.");
    return next;
  }
  if (next.goal.type === "clear" && living(next).length === 0) {
    next.phase = "won";
    pushFeed(next, "Stanza pulita.");
    return next;
  }
  return beginTurn(next);
}

export type CombatInit = {
  mode: "run" | "puzzle";
  puzzleId?: number;
  title: string;
  width: number;
  height: number;
  tiles: CombatState["tiles"];
  hero: CombatState["hero"];
  enemies: Enemy[];
  deck: Card[];
  handLimit: number;
  relics: CombatState["relics"];
  goal: CombatState["goal"];
  maxTurns?: number;
  maxPlays?: number;
  fixedDeck: boolean;
  rng: number;
  hint?: string;
  idea?: string;
};

export function startCombat(init: CombatInit): CombatState {
  let draw = init.deck.slice();
  let rng = init.rng >>> 0 || 1;
  if (!init.fixedDeck) {
    const sh = shuffle(draw, rng);
    draw = sh.items;
    rng = sh.seed;
  }
  const opened: CombatState = {
    mode: init.mode,
    puzzleId: init.puzzleId,
    title: init.title,
    width: init.width,
    height: init.height,
    tiles: init.tiles.slice(),
    hero: clone(init.hero),
    enemies: clone(init.enemies),
    draw,
    hand: [],
    discard: [],
    handLimit: init.handLimit,
    turn: 0,
    playsThisTurn: 0,
    playsTotal: 0,
    lastCard: null,
    hitIds: [],
    multiAwarded: false,
    feed: [],
    phase: "player",
    loss: "",
    undo: [],
    goal: init.goal,
    maxTurns: init.maxTurns,
    maxPlays: init.maxPlays,
    relics: init.relics.slice(),
    fixedDeck: init.fixedDeck,
    rng,
    hint: init.hint ?? "",
    idea: init.idea ?? "",
    phasesSurvived: 0,
    slain: 0,
  };
  if (opened.relics.includes("lantern")) {
    for (const e of opened.enemies) if (e.kind === "mimic") e.revealed = true;
  }
  return beginTurn(opened);
}

export function playSolution(state: CombatState, steps: { play: string; x?: number; y?: number }[] | ("pass" | { play: string; x?: number; y?: number })[]): CombatState {
  let s = state;
  for (const step of steps) {
    if (s.phase !== "player" || s.hero.hp <= 0) break;
    if (step === "pass") s = passTurn(s);
    else if (step.x === undefined || step.y === undefined) s = applyCard(s, step.play);
    else s = applyCard(s, step.play, { x: step.x, y: step.y });
  }
  return s;
}

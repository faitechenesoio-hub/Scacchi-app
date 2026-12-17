import { ALL_SEALS, RELICS, SEAL_NAME, relicInfo } from "./catalog.ts";
import { applyCard, passTurn, undo } from "./combat.ts";
import { createRun, generateCombat, randomCard } from "./generate.ts";
import { loadPuzzle } from "./puzzles.ts";
import { pick, rngNext, uid } from "./rng.ts";
import type { AppState, Card, ClassId, CombatState, Meta, Offer, Pos, RelicId, RunState, Screen, Seal, Settings, ShopItem } from "./types.ts";

export const SAVE_KEY = "ardesia-save-v1";

export function freshMeta(): Meta {
  return { puzzlesSolved: [], bestAct: 0, wins: 0, losses: 0, kills: 0 };
}

export function initialApp(): AppState {
  return {
    screen: "title",
    settings: { muted: false, haptic: true },
    meta: freshMeta(),
    run: null,
    combat: null,
    selectedCard: null,
    offers: [],
    pendingSeal: null,
    pendingGold: 0,
    shopItems: [],
    eventVariant: 0,
    inspectId: null,
    puzzleWon: false,
    upgradeFrom: null,
  };
}

function current(run: RunState) {
  return run.acts[run.act - 1]!.nodes[run.node]!;
}

export function roomGold(act: number, kind: string): number {
  if (kind === "boss") return 18 + act * 6;
  if (kind === "elite") return 14 + act * 4;
  return 8 + act * 3;
}

function mergeDeck(combat: CombatState): Card[] {
  return [...combat.draw, ...combat.hand, ...combat.discard].map((c) => ({
    ...c,
    seals: c.seals.slice(),
  }));
}

function withRun(state: AppState, run: RunState, patch: Partial<AppState> = {}): AppState {
  return { ...state, run, ...patch };
}

export function go(state: AppState, screen: Screen): AppState {
  return { ...state, screen, selectedCard: null, inspectId: null };
}

export function toggleSetting(state: AppState, key: keyof Settings): AppState {
  return { ...state, settings: { ...state.settings, [key]: !state.settings[key] } };
}

export function startRun(state: AppState, classId: ClassId): AppState {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0 || 1;
  const run = createRun(classId, seed);
  return { ...state, run, combat: null, screen: "map", offers: [], selectedCard: null };
}

export function enterNode(state: AppState): AppState {
  if (!state.run) return state;
  const node = current(state.run);
  if (node.kind === "shop") {
    return { ...state, screen: "shop", shopItems: rollShop(state.run), combat: null, selectedCard: null };
  }
  if (node.kind === "event") {
    return { ...state, screen: "event", eventVariant: node.variant, combat: null, selectedCard: null };
  }
  const tier = node.kind === "boss" ? "boss" : node.kind === "elite" ? "elite" : "combat";
  const combat = generateCombat(state.run, tier, node.roomSeed, node.name);
  return { ...state, screen: "combat", combat, selectedCard: null, inspectId: null };
}

export function selectCard(state: AppState, uid: string | null): AppState {
  return { ...state, selectedCard: uid, inspectId: null };
}

export function inspect(state: AppState, id: string | null): AppState {
  return { ...state, inspectId: id };
}

export function playSelected(state: AppState, at?: Pos): AppState {
  if (!state.combat || !state.selectedCard || state.combat.phase !== "player") return state;
  const card = state.combat.hand.find((c) => c.uid === state.selectedCard);
  if (!card) return state;
  const next = applyCard(state.combat, card.uid, at);
  if (next === state.combat) return state;
  return { ...state, combat: next, selectedCard: null, inspectId: null };
}

export function undoPlay(state: AppState): AppState {
  if (!state.combat) return state;
  return { ...state, combat: undo(state.combat), selectedCard: null };
}

export function endTurn(state: AppState): AppState {
  if (!state.combat) return state;
  return { ...state, combat: passTurn(state.combat), selectedCard: null, inspectId: null };
}

export function openPuzzle(state: AppState, id: number): AppState {
  return {
    ...state,
    screen: "combat",
    combat: loadPuzzle(id),
    selectedCard: null,
    inspectId: null,
    puzzleWon: false,
  };
}

export function retryPuzzle(state: AppState): AppState {
  if (!state.combat?.puzzleId) return state;
  return openPuzzle(state, state.combat.puzzleId);
}

function noteKills(state: AppState, combat: CombatState): Meta {
  const slain = Math.max(0, combat.enemies.length === 0 ? 0 : 0);
  void slain;
  return state.meta;
}

export function collect(state: AppState): AppState {
  const combat = state.combat;
  if (!combat || combat.phase !== "won") return state;
  if (combat.mode === "puzzle" && combat.puzzleId) {
    const solved = state.meta.puzzlesSolved.includes(combat.puzzleId)
      ? state.meta.puzzlesSolved
      : [...state.meta.puzzlesSolved, combat.puzzleId];
    return {
      ...state,
      screen: "puzzle-end",
      puzzleWon: true,
      meta: { ...state.meta, puzzlesSolved: solved },
    };
  }
  if (!state.run) return state;
  const node = current(state.run);
  const gold = roomGold(state.run.act, node.kind);
  const kills = state.run.kills + Math.max(0, countDead(combat));
  const run: RunState = {
    ...state.run,
    hp: Math.max(1, combat.hero.hp),
    maxHp: combat.hero.maxHp,
    baseShield: combat.hero.baseShield,
    deck: mergeDeck(combat),
    gold: state.run.gold + gold,
    kills,
    roomsCleared: state.run.roomsCleared + 1,
    relics: combat.relics.slice(),
  };
  const offers = makeOffers(run, node.kind);
  return {
    ...state,
    run,
    offers,
    pendingGold: gold,
    screen: "reward",
    combat: null,
    selectedCard: null,
    meta: { ...state.meta, kills: state.meta.kills + Math.max(0, countDead(combat)), bestAct: Math.max(state.meta.bestAct, state.run.act) },
  };
}

function countDead(combat: CombatState): number {
  return combat.slain;
}

function giveRelic(run: RunState, relic: RelicId): RunState {
  if (run.relics.includes(relic)) return run;
  const next = { ...run, relics: [...run.relics, relic] };
  if (relic === "lantern") next.baseShield += 1;
  if (relic === "slateHeart") {
    next.maxHp += 4;
    next.hp = Math.min(next.maxHp, next.hp + 4);
  }
  return next;
}

function advance(state: AppState): AppState {
  const run = state.run;
  if (!run) return state;
  const node = current(run);
  if (node.kind === "boss" && run.act === 3) {
    return {
      ...state,
      screen: "victory",
      offers: [],
      pendingSeal: null,
      upgradeFrom: null,
      meta: { ...state.meta, wins: state.meta.wins + 1, bestAct: 3 },
    };
  }
  let act = run.act;
  let nodeIndex = run.node + 1;
  let hp = run.hp;
  if (nodeIndex >= run.acts[act - 1]!.nodes.length) {
    if (act >= 3) {
      return { ...state, screen: "victory", meta: { ...state.meta, wins: state.meta.wins + 1, bestAct: 3 } };
    }
    act = (act + 1) as 1 | 2 | 3;
    nodeIndex = 0;
    const heal = Math.max(4, Math.round(run.maxHp * 0.3));
    hp = Math.min(run.maxHp, hp + heal);
  }
  return {
    ...state,
    screen: "map",
    combat: null,
    offers: [],
    pendingSeal: null,
    upgradeFrom: null,
    shopItems: [],
    run: { ...run, act, node: nodeIndex, hp },
  };
}

function availableRelic(run: RunState, seed: number): { relic: RelicId | null; seed: number } {
  const left = RELICS.map((r) => r.id).filter((id) => !run.relics.includes(id));
  if (!left.length) return { relic: null, seed };
  const rolled = pick(left, seed);
  return { relic: rolled.item, seed: rolled.seed };
}

export function makeOffers(run: RunState, kind: string): Offer[] {
  let seed = run.rng;
  const cardRoll = randomCard(seed, run.classId);
  seed = cardRoll.seed;
  const sealRoll = pick(ALL_SEALS, seed);
  seed = sealRoll.seed;
  const offers: Offer[] = [
    { id: uid("offer"), kind: "card", card: cardRoll.card },
    { id: uid("offer"), kind: "upgrade", seal: sealRoll.item },
  ];
  if ((kind === "elite" || kind === "boss") && run.relics.length < RELICS.length) {
    const relic = availableRelic(run, seed);
    seed = relic.seed;
    if (relic.relic) offers.push({ id: uid("offer"), kind: "relic", relic: relic.relic });
    else offers.push({ id: uid("offer"), kind: "heal", amount: Math.max(4, Math.round(run.maxHp * 0.4)) });
  } else {
    offers.push({ id: uid("offer"), kind: "heal", amount: Math.max(3, Math.round(run.maxHp * 0.3)) });
  }
  run.rng = seed;
  return offers;
}

export function chooseOffer(state: AppState, offerId: string): AppState {
  if (!state.run) return state;
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) return state;
  let run = state.run;
  if (offer.kind === "card") {
    run = { ...run, deck: [...run.deck, offer.card] };
    return advance({ ...state, run });
  }
  if (offer.kind === "heal") {
    run = { ...run, hp: Math.min(run.maxHp, run.hp + offer.amount) };
    return advance({ ...state, run });
  }
  if (offer.kind === "gold") {
    run = { ...run, gold: run.gold + offer.amount };
    return advance({ ...state, run });
  }
  if (offer.kind === "relic") {
    run = giveRelic(run, offer.relic);
    return advance({ ...state, run });
  }
  const can = run.deck.some((c) => c.seals.length < 2 && !c.seals.includes(offer.seal));
  if (!can) {
    run = { ...run, hp: Math.min(run.maxHp, run.hp + 3) };
    return advance({ ...state, run });
  }
  return { ...state, run, pendingSeal: offer.seal, screen: "upgrade", upgradeFrom: "reward" };
}

export function applyUpgrade(state: AppState, cardUid: string): AppState {
  if (!state.run || !state.pendingSeal) return state;
  const seal = state.pendingSeal;
  const deck = state.run.deck.map((c) =>
    c.uid === cardUid && c.seals.length < 2 && !c.seals.includes(seal) ? { ...c, seals: [...c.seals, seal] } : c,
  );
  const run = { ...state.run, deck };
  if (state.upgradeFrom === "shop") {
    return {
      ...state,
      run,
      pendingSeal: null,
      upgradeFrom: null,
      screen: "shop",
      shopItems: state.shopItems.map((item) =>
        item.offer.kind === "upgrade" && !item.sold ? { ...item, sold: true } : item,
      ),
    };
  }
  return advance({ ...state, run, pendingSeal: null });
}

export function cancelUpgrade(state: AppState): AppState {
  if (state.upgradeFrom === "shop") {
    const item = state.shopItems.find((i) => !i.sold && i.offer.kind === "upgrade");
    const run = state.run && item ? { ...state.run, gold: state.run.gold + item.cost } : state.run;
    return { ...state, run, screen: "shop", pendingSeal: null, upgradeFrom: null };
  }
  if (state.upgradeFrom === "event") return { ...state, screen: "event", pendingSeal: null, upgradeFrom: null };
  return { ...state, screen: "reward", pendingSeal: null, upgradeFrom: null };
}

function rollShop(run: RunState): ShopItem[] {
  let seed = run.rng;
  const a = randomCard(seed, run.classId);
  seed = a.seed;
  const seal = pick(ALL_SEALS, seed);
  seed = seal.seed;
  const relic = availableRelic(run, seed);
  seed = relic.seed;
  const healRoll = rngNext(seed);
  seed = healRoll.a;
  run.rng = seed;
  const items: ShopItem[] = [
    { id: uid("shop"), cost: 22, sold: false, offer: { id: uid("o"), kind: "card", card: a.card } },
    { id: uid("shop"), cost: 18, sold: false, offer: { id: uid("o"), kind: "upgrade", seal: seal.item } },
    { id: uid("shop"), cost: 14, sold: false, offer: { id: uid("o"), kind: "heal", amount: 6 } },
  ];
  if (relic.relic) {
    items.push({ id: uid("shop"), cost: 36, sold: false, offer: { id: uid("o"), kind: "relic", relic: relic.relic } });
  } else {
    items.push({
      id: uid("shop"),
      cost: 20,
      sold: false,
      offer: { id: uid("o"), kind: "heal", amount: 10 },
    });
  }
  return items;
}

export function buy(state: AppState, itemId: string): AppState {
  if (!state.run) return state;
  const item = state.shopItems.find((i) => i.id === itemId);
  if (!item || item.sold || state.run.gold < item.cost) return state;
  let run = { ...state.run, gold: state.run.gold - item.cost };
  const offer = item.offer;
  if (offer.kind === "upgrade") {
    return { ...state, run, pendingSeal: offer.seal, screen: "upgrade", upgradeFrom: "shop" };
  }
  if (offer.kind === "card") run = { ...run, deck: [...run.deck, offer.card] };
  if (offer.kind === "heal") run = { ...run, hp: Math.min(run.maxHp, run.hp + offer.amount) };
  if (offer.kind === "relic") run = giveRelic(run, offer.relic);
  if (offer.kind === "gold") {
    if (run.deck.length <= 6) return state;
    return state;
  }
  return {
    ...state,
    run,
    shopItems: state.shopItems.map((i) => (i.id === itemId ? { ...i, sold: true } : i)),
  };
}

export function removeForGold(state: AppState, cardUid: string): AppState {
  if (!state.run || state.run.deck.length <= 6 || state.run.gold < 12) return state;
  return {
    ...state,
    run: { ...state.run, gold: state.run.gold - 12, deck: state.run.deck.filter((c) => c.uid !== cardUid) },
  };
}

export function leaveShop(state: AppState): AppState {
  return advance(state);
}

export function resolveEvent(state: AppState, action: "blood" | "anvil" | "heal" | { copy: string } | { purge: string }): AppState {
  if (!state.run) return state;
  let run = state.run;
  if (action === "blood") {
    run = { ...run, hp: Math.max(1, run.hp - 3) };
    const relic = availableRelic(run, run.rng);
    run = { ...run, rng: relic.seed };
    if (relic.relic) run = giveRelic(run, relic.relic);
    else run = { ...run, hp: Math.min(run.maxHp, run.hp + 4) };
    return advance({ ...state, run });
  }
  if (action === "anvil") {
    const seal = pick(ALL_SEALS, run.rng);
    run = { ...run, rng: seal.seed };
    const can = run.deck.some((c) => c.seals.length < 2 && !c.seals.includes(seal.item));
    if (!can) {
      run = { ...run, hp: Math.min(run.maxHp, run.hp + 3) };
      return advance({ ...state, run });
    }
    return { ...state, run, pendingSeal: seal.item, screen: "upgrade", upgradeFrom: "event" };
  }
  if (action === "heal") {
    run = { ...run, hp: Math.min(run.maxHp, run.hp + 5), gold: run.gold + 10 };
    return advance({ ...state, run });
  }
  if ("copy" in action) {
    const found = run.deck.find((c) => c.uid === action.copy);
    if (!found) return state;
    run = { ...run, deck: [...run.deck, { ...found, uid: uid(found.kind), seals: found.seals.slice() }] };
    return advance({ ...state, run });
  }
  if (run.deck.length <= 6) return state;
  run = { ...run, deck: run.deck.filter((c) => c.uid !== action.purge), gold: run.gold + 18 };
  return advance({ ...state, run });
}

export function surrender(state: AppState): AppState {
  const combat = state.combat;
  if (combat?.mode === "puzzle") {
    return { ...state, screen: "puzzle-end", puzzleWon: false };
  }
  return {
    ...state,
    screen: "defeat",
    run: null,
    combat: null,
    meta: { ...state.meta, losses: state.meta.losses + 1 },
  };
}

export function acknowledge(state: AppState): AppState {
  if (state.combat?.mode === "puzzle" || state.screen === "puzzle-end") {
    return { ...state, screen: "puzzles", combat: null, selectedCard: null };
  }
  if (state.screen === "defeat" || state.screen === "victory") {
    return { ...initialApp(), settings: state.settings, meta: state.meta, screen: "title" };
  }
  return surrender(state);
}

export function offerLabel(offer: Offer): string {
  if (offer.kind === "card") return "Nuova carta";
  if (offer.kind === "heal") return `Cura ${offer.amount}`;
  if (offer.kind === "gold") return "Oro";
  if (offer.kind === "relic") return relicInfo(offer.relic).name;
  return "Sigillo";
}

export function sealName(seal: Seal): string {
  return SEAL_NAME[seal];
}

void noteKills;

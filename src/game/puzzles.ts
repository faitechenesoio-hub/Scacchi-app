import { startCombat } from "./combat.ts";
import { NORTH } from "./geom.ts";
import type { Card, ClassId, CombatState, Dir, Enemy, EnemyKind, PieceKind, Pos, RelicId, Seal, Step, TileKind } from "./types.ts";

export type PuzzleDef = {
  id: number;
  title: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  blurb: string;
  idea: string;
  w: number;
  h: number;
  pillars: Pos[];
  braziers: Pos[];
  hero: { x: number; y: number; facing?: Dir; hp: number; maxHp?: number; classId?: ClassId };
  enemies: Enemy[];
  cards: Card[];
  handLimit?: number;
  relics: RelicId[];
  goal: CombatState["goal"];
  maxTurns?: number;
  solution: Step[];
};

function card(uid: string, kind: PieceKind, seals: Seal[] = []): Card {
  return { uid, kind, seals };
}

function foe(
  id: string,
  kind: EnemyKind,
  name: string,
  x: number,
  y: number,
  hp: number,
  extra: Partial<Enemy> = {},
): Enemy {
  return {
    id,
    kind,
    name,
    x,
    y,
    hp,
    maxHp: hp,
    shield: 0,
    armor: 0,
    revealed: kind !== "mimic",
    phase: 0,
    summoned: false,
    intent: null,
    ...extra,
  };
}

function cells(w: number, h: number): Pos[] {
  const out: Pos[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push({ x, y });
  return out;
}

function row(y: number, w = 5): Pos[] {
  return Array.from({ length: w }, (_, x) => ({ x, y }));
}

function cross(x: number, y: number, w = 5, h = 5): Pos[] {
  const out: Pos[] = [];
  for (let i = 0; i < w; i++) if (i !== x) out.push({ x: i, y });
  for (let j = 0; j < h; j++) if (j !== y) out.push({ x, y: j });
  return out;
}

const storm = (id: string, x: number, y: number, damage: number, w = 5, h = 5): Enemy =>
  foe(id, "brazier", "Tempesta", x, y, 30, {
    script: [{ type: "pulse", squares: cells(w, h), damage, label: "Tempesta" }],
  });

export const PUZZLES: PuzzleDef[] = [
  {
    id: 1,
    title: "Diagonale del pedone",
    difficulty: 1,
    blurb: "Il Pedone non cattura di fronte. La preda è in diagonale.",
    idea: "Con la faccia a nord, cattura il goblin in alto a sinistra.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 1, 3, 1)],
    cards: [card("p", "pawn")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "p", x: 1, y: 3 }],
  },
  {
    id: 2,
    title: "Colonna della torre",
    difficulty: 1,
    blurb: "La Torre corre tutta la colonna e si ferma sul primo corpo.",
    idea: "Una Torre lungo la colonna, fino al goblin.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 2, 1, 3)],
    cards: [card("r", "rook")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "r", x: 2, y: 1 }],
  },
  {
    id: 3,
    title: "Mitra",
    difficulty: 1,
    blurb: "L'Alfiere vive sulle diagonali.",
    idea: "La diagonale da angolo a angolo prende lo scheletro.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 0, y: 4, hp: 8 },
    enemies: [foe("s", "lancer", "Scheletro Lanciere", 4, 0, 2)],
    cards: [card("b", "bishop")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "b", x: 4, y: 0 }],
  },
  {
    id: 4,
    title: "Salto del cavallo",
    difficulty: 1,
    blurb: "Due pilastri chiudono il passo. Il Cavallo non cammina: salta.",
    idea: "Il salto a L atterra sul goblin, i pilastri non contano.",
    w: 5, h: 5, pillars: [{ x: 1, y: 3 }, { x: 2, y: 3 }], braziers: [], relics: [],
    hero: { x: 1, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 2, 2, 2)],
    cards: [card("n", "knight")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "n", x: 2, y: 2 }],
  },
  {
    id: 5,
    title: "Un passo del re",
    difficulty: 1,
    blurb: "Il Re fa un solo passo, in qualunque direzione, e può catturare.",
    idea: "Passo a destra, sul goblin.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 3, 4, 2)],
    cards: [card("k", "king")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "k", x: 3, y: 4 }],
  },
  {
    id: 6,
    title: "La regina sceglie",
    difficulty: 1,
    blurb: "Un pilastro chiude la colonna. La Regina ha anche la diagonale.",
    idea: "Non insistere sulla colonna: la diagonale arriva al goblin.",
    w: 5, h: 5, pillars: [{ x: 0, y: 2 }], braziers: [], relics: [],
    hero: { x: 0, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 3, 1, 4)],
    cards: [card("q", "queen")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "q", x: 3, y: 1 }],
  },
  {
    id: 7,
    title: "Due colpi",
    difficulty: 2,
    blurb: "Nello stesso turno puoi giocare più carte. L'ordine cambia la casella da cui parti.",
    idea: "Prima il Pedone in diagonale, poi la Torre lungo la nuova colonna.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [
      foe("a", "goblin", "Goblin Predone", 1, 3, 1),
      foe("b", "goblin", "Goblin di retrovia", 1, 0, 3),
    ],
    cards: [card("p", "pawn"), card("r", "rook")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "p", x: 1, y: 3 },
      { play: "r", x: 1, y: 0 },
    ],
  },
  {
    id: 8,
    title: "Il pilastro",
    difficulty: 2,
    blurb: "La Torre non attraversa i pilastri. Esci dalla riga, poi colpisci.",
    idea: "Re un passo a nord, poi Torre lungo la riga libera.",
    w: 5, h: 5, pillars: [{ x: 2, y: 4 }], braziers: [], relics: [],
    hero: { x: 0, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 4, 3, 3)],
    cards: [card("k", "king"), card("r", "rook")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "k", x: 0, y: 3 },
      { play: "r", x: 4, y: 3 },
    ],
  },
  {
    id: 9,
    title: "Esci dalla lancia",
    difficulty: 2,
    blurb: "Lo scheletro ha già dichiarato l'affondo su tutta la colonna. Non sei obbligato a restare.",
    idea: "Un passo di Re fuori dalla colonna, poi chiudi il turno.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 6 },
    enemies: [
      foe("s", "lancer", "Scheletro Lanciere", 2, 0, 9, {
        script: [{ type: "attack", squares: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }], damage: 4, label: "Affondo" }],
      }),
    ],
    cards: [card("k", "king")],
    goal: { type: "survive", turns: 1 },
    solution: [{ play: "k", x: 1, y: 4 }, "pass"],
  },
  {
    id: 10,
    title: "Fendente",
    difficulty: 2,
    blurb: "Il Fendente colpisce un nemico adiacente e non ti sposta.",
    idea: "Colpisci il goblin davanti a te. Quello lontano non è a portata.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 2, 3, 3)],
    cards: [card("s", "slash")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "s", x: 2, y: 3 }],
  },
  {
    id: 11,
    title: "Bastione",
    difficulty: 2,
    blurb: "La tempesta colpisce ogni casella. Non puoi schivare: puoi coprirti.",
    idea: "Gioca Bastione e chiudi il turno. Lo scudo beve il colpo, e la chiusura difensiva ne aggiunge ancora.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 4, classId: "errant" },
    enemies: [storm("t", 0, 0, 5)],
    cards: [card("c", "bastion")],
    goal: { type: "survive", turns: 1 },
    solution: [{ play: "c" }, "pass"],
  },
  {
    id: 12,
    title: "Cura sul colpo mortale",
    difficulty: 2,
    blurb: "Hai 2 punti vita e la stanza pulsa per 2. Il sigillo è l'unica cura.",
    idea: "Uccidi il goblin con il Re: il sigillo cura 1, e la tempesta ti lascia a 1.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 2, maxHp: 6 },
    enemies: [
      foe("g", "goblin", "Goblin Predone", 3, 4, 1),
      foe("t", "cultist", "Veggente", 0, 0, 20, {
        script: [{ type: "pulse", squares: cells(5, 5), damage: 2, label: "Onda" }],
      }),
    ],
    cards: [card("k", "king", ["healOnKill"])],
    goal: { type: "survive", turns: 1 },
    solution: [{ play: "k", x: 3, y: 4 }, "pass"],
  },
  {
    id: 13,
    title: "La terza carta",
    difficulty: 3,
    blurb: "Ogni due carte già giocate, il colpo successivo fa +1. L'orco ha 10 punti vita.",
    idea: "Tre Fendenti di fila, senza passare. Il terzo vale 4, non 3.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 10 },
    enemies: [foe("o", "knight", "Orco di riga", 2, 3, 10)],
    cards: [card("a", "slash"), card("b", "slash"), card("c", "slash")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "a", x: 2, y: 3 },
      { play: "b", x: 2, y: 3 },
      { play: "c", x: 2, y: 3 },
    ],
  },
  {
    id: 14,
    title: "Spinta nel braciere",
    difficulty: 3,
    blurb: "La Regina da sola non basta. Il sigillo Spinta manda il nemico sul fuoco.",
    idea: "Colpisci da destra verso sinistra: il nemico arretra sul braciere e brucia.",
    w: 5, h: 5, pillars: [], braziers: [{ x: 1, y: 2 }], relics: [],
    hero: { x: 4, y: 2, hp: 8, facing: { x: -1, y: 0 } },
    enemies: [foe("g", "goblin", "Goblin Predone", 2, 2, 6)],
    cards: [card("q", "queen", ["push"])],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "q", x: 2, y: 2 }],
  },
  {
    id: 15,
    title: "Fuochi bassi",
    difficulty: 3,
    blurb: "I bracieri bruciano chi ci passa. Il Cavallo li scavalca.",
    idea: "Non camminare sulla colonna di fuoco: salta sul goblin.",
    w: 5, h: 5, pillars: [], braziers: [{ x: 2, y: 3 }, { x: 2, y: 2 }], relics: [],
    hero: { x: 2, y: 4, hp: 4 },
    enemies: [foe("g", "goblin", "Goblin Predone", 3, 2, 2)],
    cards: [card("n", "knight"), card("r", "rook")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "n", x: 3, y: 2 }],
  },
  {
    id: 16,
    title: "Pietra",
    difficulty: 3,
    blurb: "Finché il gargoyle mostra Pietrifica, i colpi non passano. Poi la pietra cade.",
    idea: "Passa il primo turno. Al secondo, la Regina lo uccide prima della spazzata.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 0, y: 4, hp: 6 },
    enemies: [
      foe("g", "gargoyle", "Gargoyle di Pietra", 2, 2, 4, {
        script: [
          { type: "guard", shield: 0, stone: true, label: "Pietrifica" },
          { type: "attack", squares: [{ x: 0, y: 4 }, { x: 2, y: 1 }, { x: 2, y: 3 }, { x: 1, y: 2 }, { x: 3, y: 2 }], damage: 6, label: "Spazzata" },
        ],
      }),
    ],
    cards: [card("q", "queen"), card("p", "pawn")],
    goal: { type: "clear" },
    maxTurns: 2,
    solution: ["pass", { play: "q", x: 2, y: 2 }],
  },
  {
    id: 17,
    title: "Forziere",
    difficulty: 3,
    blurb: "Il mimic morde se inizi il turno al suo fianco. Da lontano è solo un bersaglio.",
    idea: "Torre lungo la colonna. Non avvicinarti con il Re.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 5 },
    enemies: [foe("m", "mimic", "Mimic", 2, 1, 3, { revealed: false })],
    cards: [card("r", "rook"), card("k", "king")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "r", x: 2, y: 1 }],
  },
  {
    id: 18,
    title: "Prima dell'evocazione",
    difficulty: 3,
    blurb: "Se il cultista vive la fine del turno, chiama uno scheletro. Ha 3 punti vita.",
    idea: "Alfiere sulla diagonale (ti fermi prima, lui resta a 1), poi il Re chiude.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 4, y: 4, hp: 8 },
    enemies: [
      foe("c", "cultist", "Cultista", 0, 0, 3, {
        script: [{ type: "summon", kind: "lancer", at: { x: 0, y: 1 }, hp: 3, name: "Scheletro evocato", label: "Evoca" }],
      }),
    ],
    cards: [card("b", "bishop"), card("k", "king")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "b", x: 0, y: 0 },
      { play: "k", x: 0, y: 0 },
    ],
  },
  {
    id: 19,
    title: "Armatura",
    difficulty: 4,
    blurb: "L'armatura toglie 1 a ogni colpo. Senza il bonus della terza carta resta in vita.",
    idea: "Tre Fendenti. I primi due fanno 2, il terzo 3 grazie al combo. Totale 7.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [
      foe("k", "knight", "Cavaliere Nero", 2, 3, 7, {
        armor: 1,
        script: [{ type: "attack", squares: [{ x: 2, y: 4 }], damage: 8, label: "Fendente pesante" }],
      }),
    ],
    cards: [card("a", "slash"), card("b", "slash"), card("c", "slash")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "a", x: 2, y: 3 },
      { play: "b", x: 2, y: 3 },
      { play: "c", x: 2, y: 3 },
    ],
  },
  {
    id: 20,
    title: "Punta della torre",
    difficulty: 3,
    blurb: "Porti la Punta della Torre: le Torri fanno +1. L'Alfiere, qui, non chiude.",
    idea: "Torre sulla colonna. 3+1 fanno 4, esatti.",
    w: 5, h: 5, pillars: [], braziers: [], relics: ["rookTip"],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [
      foe("g", "goblin", "Goblin Predone", 2, 1, 4),
      foe("d", "goblin", "Esca", 0, 2, 5),
    ],
    cards: [card("r", "rook"), card("b", "bishop")],
    goal: { type: "kill", id: "g" },
    maxTurns: 1,
    solution: [{ play: "r", x: 2, y: 1 }],
  },
  {
    id: 21,
    title: "Anello del pedone",
    difficulty: 3,
    blurb: "Senza l'Anello il Pedone guarda solo avanti. Il portale è di lato.",
    idea: "Passo laterale sull'uscita. Non avanzare.",
    w: 5, h: 5, pillars: [], braziers: [], relics: ["pawnRing"],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 2, 0, 3)],
    cards: [card("p", "pawn")],
    goal: { type: "reach", x: 1, y: 4 },
    maxTurns: 1,
    solution: [{ play: "p", x: 1, y: 4 }],
  },
  {
    id: 22,
    title: "Pesca",
    difficulty: 3,
    blurb: "In mano hai una sola carta, ma il sigillo ne pesca un'altra.",
    idea: "Fendente (pesca), poi il secondo Fendente sullo stesso goblin.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("g", "goblin", "Goblin Predone", 2, 3, 6)],
    cards: [card("a", "slash", ["draw"]), card("b", "slash")],
    handLimit: 1,
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "a", x: 2, y: 3 },
      { play: "b", x: 2, y: 3 },
    ],
  },
  {
    id: 23,
    title: "Alfiere arcano",
    difficulty: 3,
    blurb: "Questa classe dà +1 ad Alfiere e Raggio. Il nemico ha 3 punti vita.",
    idea: "L'Alfiere qui fa 3, non 2. Una diagonale basta.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 0, y: 4, hp: 8, classId: "arcane" },
    enemies: [foe("g", "goblin", "Goblin Predone", 3, 1, 3)],
    cards: [card("b", "bishop"), card("p", "pawn")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "b", x: 3, y: 1 }],
  },
  {
    id: 24,
    title: "Torre d'assedio",
    difficulty: 3,
    blurb: "La Torre d'Assedio dà +1 a Torre e Fendente.",
    idea: "Torre sulla colonna: 4 danni esatti.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 10, classId: "siege" },
    enemies: [foe("g", "knight", "Cavaliere Nero", 2, 0, 4)],
    cards: [card("r", "rook")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [{ play: "r", x: 2, y: 0 }],
  },
  {
    id: 25,
    title: "L'ordine giusto",
    difficulty: 4,
    blurb: "Due nemici, due carte. Se salti prima, la Torre non ha più la linea.",
    idea: "Prima la Torre sullo scheletro in colonna, poi il Cavallo sul goblin a destra.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 1, y: 4, hp: 8 },
    enemies: [
      foe("s", "lancer", "Scheletro Lanciere", 1, 0, 3),
      foe("g", "goblin", "Goblin Predone", 2, 2, 2),
    ],
    cards: [card("r", "rook"), card("n", "knight")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "r", x: 1, y: 0 },
      { play: "n", x: 2, y: 2 },
    ],
  },
  {
    id: 26,
    title: "Fuori dalla riga",
    difficulty: 4,
    blurb: "La lancia segna tutta la tua riga. La diagonale utile nasce solo un passo più su, e un pilastro chiude quella di partenza.",
    idea: "Riposizionati a nord, poi Alfiere sul goblin in diagonale. Ucciderlo è la vittoria.",
    w: 5, h: 5, pillars: [{ x: 3, y: 3 }], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [
      foe("s", "lancer", "Scheletro Lanciere", 0, 4, 6, {
        script: [{ type: "attack", squares: row(4), damage: 5, label: "Affondo" }],
      }),
      foe("prey", "goblin", "Goblin sentinella", 0, 1, 2),
    ],
    cards: [card("z", "reposition"), card("b", "bishop")],
    goal: { type: "kill", id: "prey" },
    maxTurns: 1,
    solution: [
      { play: "z", x: 2, y: 3 },
      { play: "b", x: 0, y: 1 },
    ],
  },
  {
    id: 27,
    title: "Portale in due salti",
    difficulty: 4,
    blurb: "La colonna centrale è murata. Il portale è in fondo. Non devi pulire la stanza.",
    idea: "Cavallo su (d,3) del reticolo — due a destra e uno su, in coordinate di gioco (3,2) — poi Cavallo sul portale.",
    w: 5, h: 5,
    pillars: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }],
    braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 8 },
    enemies: [foe("m", "mimic", "Mimic", 0, 0, 4, { revealed: false })],
    cards: [card("a", "knight"), card("b", "knight")],
    goal: { type: "reach", x: 2, y: 0 },
    maxTurns: 1,
    solution: [
      { play: "a", x: 3, y: 2 },
      { play: "b", x: 2, y: 0 },
    ],
  },
  {
    id: 28,
    title: "Sigillo della combo",
    difficulty: 4,
    blurb: "Il Sigillo raddoppia il bonus: +2 alla terza carta, non +1. L'orco ha 11 punti vita.",
    idea: "Tre Fendenti. 3 + 3 + 5.",
    w: 5, h: 5, pillars: [], braziers: [], relics: ["comboSeal"],
    hero: { x: 2, y: 4, hp: 10 },
    enemies: [foe("o", "knight", "Orco", 2, 3, 11)],
    cards: [card("a", "slash"), card("b", "slash"), card("c", "slash")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "a", x: 2, y: 3 },
      { play: "b", x: 2, y: 3 },
      { play: "c", x: 2, y: 3 },
    ],
  },
  {
    id: 29,
    title: "Sentinella",
    difficulty: 5,
    blurb: "Scacchiera 6×6. La Sentinella ha 6 punti vita sulla diagonale lunga. Un goblin distrae, non è il bersaglio.",
    idea: "Regina sulla diagonale: restano 2 e tu ti fermi accanto. L'Alfiere chiude.",
    w: 6, h: 6,
    pillars: [{ x: 5, y: 2 }, { x: 2, y: 5 }],
    braziers: [], relics: [],
    hero: { x: 5, y: 5, hp: 12 },
    enemies: [
      foe("boss", "sentinel", "Sentinella della Torre", 0, 0, 6, {
        script: [{ type: "attack", squares: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 4 }], damage: 4, label: "Raffica" }],
      }),
      foe("g", "goblin", "Goblin di guardia", 5, 0, 3, {
        script: [{ type: "wait", label: "Attende" }],
      }),
    ],
    cards: [card("q", "queen"), card("b", "bishop")],
    goal: { type: "kill", id: "boss" },
    maxTurns: 1,
    solution: [
      { play: "q", x: 0, y: 0 },
      { play: "b", x: 0, y: 0 },
    ],
  },
  {
    id: 30,
    title: "Croce del re",
    difficulty: 5,
    blurb: "Il Re Senza Corona ha già segnato riga e colonna. Ha 8 punti vita e tu sei sulla colonna.",
    idea: "Torre (resti a un passo, lui a 5), Regina (resta a 1), Re per chiudere. Uccidilo prima che la croce cada.",
    w: 5, h: 5, pillars: [], braziers: [], relics: [],
    hero: { x: 2, y: 4, hp: 12 },
    enemies: [
      foe("boss", "lichking", "Re Senza Corona", 2, 2, 8, {
        script: [{ type: "attack", squares: cross(2, 2), damage: 5, label: "Croce reale" }],
      }),
    ],
    cards: [card("r", "rook"), card("q", "queen"), card("k", "king")],
    goal: { type: "clear" },
    maxTurns: 1,
    solution: [
      { play: "r", x: 2, y: 2 },
      { play: "q", x: 2, y: 2 },
      { play: "k", x: 2, y: 2 },
    ],
  },
];

export function puzzleById(id: number): PuzzleDef | undefined {
  return PUZZLES.find((p) => p.id === id);
}

export function makePuzzle(def: PuzzleDef): CombatState {
  const tiles: TileKind[] = Array.from({ length: def.w * def.h }, () => "floor");
  for (const p of def.pillars) tiles[p.y * def.w + p.x] = "pillar";
  for (const p of def.braziers) tiles[p.y * def.w + p.x] = "brazier";
  if (def.goal.type === "reach") tiles[def.goal.y * def.w + def.goal.x] = "exit";
  const classId = def.hero.classId ?? "errant";
  return startCombat({
    mode: "puzzle",
    puzzleId: def.id,
    title: def.title,
    width: def.w,
    height: def.h,
    tiles: tiles.slice(),
    hero: {
      x: def.hero.x,
      y: def.hero.y,
      facing: def.hero.facing ?? NORTH,
      hp: def.hero.hp,
      maxHp: def.hero.maxHp ?? Math.max(def.hero.hp, 10),
      shield: 0,
      baseShield: 0,
      classId,
    },
    enemies: def.enemies,
    deck: def.cards,
    handLimit: def.handLimit ?? Math.max(5, def.cards.length),
    relics: def.relics,
    goal: def.goal,
    maxTurns: def.maxTurns,
    fixedDeck: true,
    rng: 1,
    hint: def.blurb,
    idea: def.idea,
  });
}

export function loadPuzzle(id: number): CombatState {
  const def = puzzleById(id);
  if (!def) throw new Error(`Puzzle ${id} assente`);
  return makePuzzle(def);
}

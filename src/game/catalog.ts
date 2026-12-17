import type { Card, ClassId, EnemyKind, PieceKind, RelicId, Seal } from "./types.ts";

export const BASE_DAMAGE: Record<PieceKind, number> = {
  pawn: 1,
  knight: 2,
  bishop: 2,
  rook: 3,
  queen: 4,
  king: 2,
  slash: 3,
  arcane: 2,
  bastion: 0,
  reposition: 0,
};

export const PIECE_NAME: Record<PieceKind, string> = {
  pawn: "Pedone",
  rook: "Torre",
  bishop: "Alfiere",
  knight: "Cavallo",
  queen: "Regina",
  king: "Re",
  slash: "Fendente",
  bastion: "Bastione",
  reposition: "Riposizionamento",
  arcane: "Raggio arcano",
};

export const PIECE_RULE: Record<PieceKind, string> = {
  pawn: "Un passo in avanti su casella vuota, oppure cattura in diagonale avanti. Non cattura di fronte.",
  rook: "Qualsiasi numero di caselle in orizzontale o verticale. Si ferma sul primo nemico o prima di un pilastro.",
  bishop: "Qualsiasi numero di caselle in diagonale. Pilastri e nemici chiudono la retta.",
  knight: "Salto a L (2+1). Ignora pilastri, bracieri e unità in mezzo.",
  queen: "Come Torre e Alfiere insieme: una sola retta per carta.",
  king: "Un passo in una delle otto direzioni. Se la casella ha un nemico, lo colpisci.",
  slash: "Colpo senza spostarti: solo un nemico ortogonalmente adiacente.",
  bastion: "Non ti muovi. Ottieni scudo subito. Se chiudi il turno con questa carta, +2 scudo extra prima dei nemici.",
  reposition: "Un passo su una casella vuota, anche in diagonale. Non attacca.",
  arcane: "Il primo nemico su una diagonale, senza muoverti. I pilastri bloccano il raggio.",
};

export const SEAL_NAME: Record<Seal, string> = {
  damage: "+1 Danno",
  shield: "+2 Scudo",
  healOnKill: "Cura 1 al colpo mortale",
  push: "Spinta di 1",
  draw: "Pesca 1",
};

export const SEAL_RULE: Record<Seal, string> = {
  damage: "Il colpo di questa carta infligge 1 danno in più.",
  shield: "Quando giochi la carta ottieni 2 scudo (il Bastione lo include già).",
  healOnKill: "Se questa carta uccide, recuperi 1 punto vita.",
  push: "Se il colpo non uccide subito, il nemico arretra di una casella. Un braciere dietro di lui lo brucia.",
  draw: "Dopo la carta peschi 1 carta. Se il mazzo è vuoto si rimescolano gli scarti.",
};

export const ALL_SEALS: Seal[] = ["damage", "shield", "healOnKill", "push", "draw"];

export type DamageCtx = {
  classId: ClassId;
  relics: readonly RelicId[];
  playsBefore: number;
};

/**
 * Danno del colpo PRIMA di armatura e scudo nemico.
 * Il bonus combo conta le carte già giocate in questo turno: +1 ogni 2 carte
 * (la terza, la quinta…). Sigillo della Combo: quel bonus è doppio.
 */
export function strikeDamage(card: Card, ctx: DamageCtx): number {
  let d = BASE_DAMAGE[card.kind];
  if (card.seals.includes("damage")) d += 1;
  if (ctx.classId === "siege" && (card.kind === "rook" || card.kind === "slash")) d += 1;
  if (ctx.classId === "arcane" && (card.kind === "bishop" || card.kind === "arcane")) d += 1;
  if (ctx.relics.includes("rookTip") && card.kind === "rook") d += 1;
  const steps = Math.floor(ctx.playsBefore / 2);
  d += ctx.relics.includes("comboSeal") ? steps * 2 : steps;
  return d;
}

/** Scudo guadagnato giocando Bastione. Il Cavaliere Errante ne fa uno in più. */
export function bastionGain(card: Card, classId: ClassId): number {
  let s = 3;
  if (card.seals.includes("shield")) s += 2;
  if (classId === "errant") s += 1;
  return s;
}

export function isDefensive(card: Card): boolean {
  return card.kind === "bastion" || card.seals.includes("shield");
}

export type ClassInfo = {
  id: ClassId;
  name: string;
  epithet: string;
  maxHp: number;
  baseShield: number;
  blurb: string;
  perk: string;
};

export const CLASSES: ClassInfo[] = [
  {
    id: "errant",
    name: "Cavaliere Errante",
    epithet: "Scudo e misura",
    maxHp: 14,
    baseShield: 2,
    blurb: "Mazzo bilanciato. Lo scudo di partenza assorbe il primo scambio.",
    perk: "Bastione dà +1 scudo. Scudo base 2, ogni turno.",
  },
  {
    id: "siege",
    name: "Torre d'Assedio",
    epithet: "Linee spezzate",
    maxHp: 16,
    baseShield: 1,
    blurb: "Più punti vita, mazzo ortogonale. La Torre e il Fendente colpiscono più forte.",
    perk: "Torre e Fendente: +1 danno.",
  },
  {
    id: "arcane",
    name: "Alfiere Arcano",
    epithet: "Diagonali di vetro",
    maxHp: 11,
    baseShield: 0,
    blurb: "Fragile, ma Alfiere e Raggio arcano infliggono +1. Pesca angoli che gli altri non vedono.",
    perk: "Alfiere e Raggio arcano: +1 danno.",
  },
];

export function classInfo(id: ClassId): ClassInfo {
  return CLASSES.find((c) => c.id === id)!;
}

const STARTER: Record<ClassId, PieceKind[]> = {
  errant: [
    "pawn",
    "pawn",
    "knight",
    "knight",
    "rook",
    "bishop",
    "king",
    "king",
    "slash",
    "bastion",
    "reposition",
    "rook",
  ],
  siege: [
    "rook",
    "rook",
    "rook",
    "pawn",
    "pawn",
    "king",
    "slash",
    "slash",
    "bastion",
    "queen",
    "knight",
    "reposition",
  ],
  arcane: [
    "bishop",
    "bishop",
    "bishop",
    "pawn",
    "pawn",
    "arcane",
    "arcane",
    "queen",
    "king",
    "reposition",
    "knight",
    "slash",
  ],
};

export function starterKinds(id: ClassId): PieceKind[] {
  return STARTER[id].slice();
}

export const CARD_POOL: PieceKind[] = [
  "pawn",
  "pawn",
  "rook",
  "rook",
  "bishop",
  "bishop",
  "knight",
  "knight",
  "queen",
  "king",
  "slash",
  "bastion",
  "reposition",
  "arcane",
];

export type RelicInfo = {
  id: RelicId;
  name: string;
  rule: string;
};

export const RELICS: RelicInfo[] = [
  {
    id: "knightVeil",
    name: "Velo del Cavallo",
    rule: "Ogni uccisione con una carta Cavallo pesca 1 carta.",
  },
  {
    id: "rookTip",
    name: "Punta della Torre",
    rule: "Le carte Torre infliggono +1 danno.",
  },
  {
    id: "pawnRing",
    name: "Anello del Pedone",
    rule: "Il Pedone può anche fare un passo laterale su una casella vuota.",
  },
  {
    id: "slateHeart",
    name: "Cuore d'Ardesia",
    rule: "+4 punti vita massimi e cura 4 subito.",
  },
  {
    id: "comboSeal",
    name: "Sigillo della Combo",
    rule: "Il bonus combo raddoppia: +2 danni ogni due carte, invece di +1.",
  },
  {
    id: "lantern",
    name: "Lanterna del Dungeon",
    rule: "+1 scudo base. I mimic iniziano aperti. Mano +1 carta.",
  },
];

export function relicInfo(id: RelicId): RelicInfo {
  return RELICS.find((r) => r.id === id)!;
}

export type EnemyInfo = {
  kind: EnemyKind;
  name: string;
  hp: number;
  armor: number;
  blurb: string;
  tell: string;
};

export const ENEMY_INFO: EnemyInfo[] = [
  {
    kind: "goblin",
    name: "Goblin Predone",
    hp: 3,
    armor: 0,
    blurb: "Veloce, da mischia. Se è lontano avanza di una casella.",
    tell: "Morso 2 se ti è adiacente dopo il passo.",
  },
  {
    kind: "lancer",
    name: "Scheletro Lanciere",
    hp: 3,
    armor: 0,
    blurb: "Se siete sulla stessa riga o colonna, senza pilastri in mezzo, carica la lancia.",
    tell: "Affondo 3 lungo la retta, fino a 4 caselle.",
  },
  {
    kind: "gargoyle",
    name: "Gargoyle di Pietra",
    hp: 6,
    armor: 1,
    blurb: "Un turno si pietrifica e ignora i colpi, il turno dopo spazza le quattro caselle ortogonali.",
    tell: "Pietra: i danni diventano zero. Poi spazzata 4.",
  },
  {
    kind: "cultist",
    name: "Cultista",
    hp: 4,
    armor: 0,
    blurb: "Dal secondo turno evoca uno scheletro, altrimenti lancia un fulmine se ha linea.",
    tell: "Fulmine 2. L'evocazione agisce solo dal turno dopo.",
  },
  {
    kind: "knight",
    name: "Cavaliere Nero",
    hp: 8,
    armor: 1,
    blurb: "Avanza fino a due caselle e, se ti raggiunge, colpisce forte.",
    tell: "Colpo 4 in mischia. L'armatura toglie 1 a ogni danno.",
  },
  {
    kind: "mimic",
    name: "Mimic",
    hp: 5,
    armor: 0,
    blurb: "Sembra un forziere. Da lontano aspetta; se inizi il turno adiacente, morde.",
    tell: "Morso 3. Uccidilo da lontano.",
  },
  {
    kind: "brazier",
    name: "Braciere Animato",
    hp: 4,
    armor: 0,
    blurb: "Non si muove. Ogni turno incendia le quattro caselle ai suoi lati.",
    tell: "Vampata 2. Il braciere-casella, invece, brucia solo chi ci passa.",
  },
  {
    kind: "warden",
    name: "Custode del Cortile",
    hp: 14,
    armor: 1,
    blurb: "Boss del primo piano. Alterna spazzata di riga, di colonna e un martello adiacente.",
    tell: "Sotto metà vita i numeri salgono di 1.",
  },
  {
    kind: "sentinel",
    name: "Sentinella della Torre",
    hp: 13,
    armor: 0,
    blurb: "Boss del secondo piano. Tira in linea retta; ogni terzo turno una raffica intorno a te.",
    tell: "Tiro 3, raffica sulle caselle vicine a dove sei ora.",
  },
  {
    kind: "lichking",
    name: "Re Senza Corona",
    hp: 18,
    armor: 1,
    blurb: "Boss finale. Prima cammina come un re, poi la croce della sua riga e colonna, infine tutto insieme.",
    tell: "Tre fasi, in base ai punti vita rimasti.",
  },
];

export function enemyInfo(kind: EnemyKind): EnemyInfo {
  return ENEMY_INFO.find((e) => e.kind === kind)!;
}

export const HAND_LIMIT = 5;

export const ACTS = [
  { name: "Cortile Sommerso", epithet: "Acqua fino alle caviglie, merli spezzati." },
  { name: "Galleria della Torre", epithet: "Scale a chiocciola e feritoie." },
  { name: "Cripta del Re", epithet: "L'ultima scacchiera, sotto la corona vuota." },
] as const;

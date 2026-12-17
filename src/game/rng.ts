/** Mulberry32: seed intero dentro lo stato, così undo e salvataggio restano deterministici. */

export function rngNext(a: number): { n: number; a: number } {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const n = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { n, a: a >>> 0 };
}

export function shuffle<T>(list: T[], seed: number): { items: T[]; seed: number } {
  const items = list.slice();
  let a = seed >>> 0;
  for (let i = items.length - 1; i > 0; i--) {
    const roll = rngNext(a);
    a = roll.a;
    const j = Math.floor(roll.n * (i + 1));
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
  return { items, seed: a };
}

export function pick<T>(list: T[], seed: number): { item: T; seed: number } {
  const roll = rngNext(seed);
  const item = list[Math.floor(roll.n * list.length) % list.length]!;
  return { item, seed: roll.a };
}

let seq = 1;

export function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq.toString(36)}`;
}

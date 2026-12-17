import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strikeDamage } from "./catalog.ts";
import { applyCard, passTurn, playSolution, undo } from "./combat.ts";
import { createRun, generateCombat, openingIsFair } from "./generate.ts";
import { legalTargets } from "./moves.ts";
import { PUZZLES, loadPuzzle } from "./puzzles.ts";

describe("puzzle solutions", () => {
  for (const def of PUZZLES) {
    it(`${def.id} ${def.title} solves`, () => {
      const start = loadPuzzle(def.id);
      const end = playSolution(start, def.solution);
      assert.equal(
        end.phase,
        "won",
        `phase=${end.phase} loss=${end.loss} hp=${end.hero.hp} pos=${end.hero.x},${end.hero.y} enemies=${end.enemies.map((e) => `${e.id}:${e.hp}@${e.x},${e.y}`).join(" ")} feed=${end.feed.join(" | ")}`,
      );
    });
  }
});

describe("rules", () => {
  it("rook stops before a pillar and on the first enemy", () => {
    const s = loadPuzzle(8);
    const rook = s.hand.find((c) => c.kind === "rook")!;
    const targets = legalTargets(s, rook);
    assert.equal(targets.some((t) => t.x === 4 && t.y === 4), false);
    assert.equal(targets.some((t) => t.x === 4 && t.y === 3), false);
  });

  it("pawn does not capture forward", () => {
    const s = loadPuzzle(2);
    const pawnish = loadPuzzle(1);
    const pawn = pawnish.hand[0]!;
    const targets = legalTargets(pawnish, pawn);
    assert.ok(targets.some((t) => t.x === 1 && t.y === 3 && t.enemyId));
    assert.equal(
      targets.some((t) => t.x === 2 && t.y === 3 && t.enemyId),
      false,
    );
    void s;
  });

  it("knight jumps a pillar", () => {
    const s = loadPuzzle(4);
    const knight = s.hand[0]!;
    const targets = legalTargets(s, knight);
    assert.ok(targets.some((t) => t.x === 2 && t.y === 2 && t.enemyId));
  });

  it("combo adds +1 on the third card only", () => {
    const card = { uid: "x", kind: "slash" as const, seals: [] as const };
    const ctx = { classId: "errant" as const, relics: [] as const, playsBefore: 0 };
    assert.equal(strikeDamage({ ...card, seals: [] }, { ...ctx, playsBefore: 0 }), 3);
    assert.equal(strikeDamage({ ...card, seals: [] }, { ...ctx, playsBefore: 1 }), 3);
    assert.equal(strikeDamage({ ...card, seals: [] }, { ...ctx, playsBefore: 2 }), 4);
    assert.equal(
      strikeDamage({ ...card, seals: [] }, { classId: "errant", relics: ["comboSeal"], playsBefore: 2 }),
      5,
    );
  });

  it("shield absorbs before hp and undo restores", () => {
    let s = loadPuzzle(12);
    const before = s.hero.hp;
    s = applyCard(s, "k", { x: 3, y: 4 });
    assert.ok(s.hero.hp > before);
    s = passTurn(s);
    assert.equal(s.phase, "won");
    const fought = loadPuzzle(11);
    const played = applyCard(fought, "c");
    assert.ok(played.hero.shield >= 4);
    const back = undo(played);
    assert.equal(back.hero.shield, 0);
    assert.equal(back.hand.length, 1);
  });

  it("generated rooms are not turn-1 lethal", () => {
    for (const classId of ["errant", "siege", "arcane"] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        const run = createRun(classId, seed * 17 + 3);
        run.hp = run.maxHp;
        for (const tier of ["combat", "elite", "boss"] as const) {
          const room = generateCombat(run, tier, seed * 100 + tier.length, tier);
          assert.equal(openingIsFair(room), true, `${classId} ${tier} seed ${seed} unfair`);
          assert.ok(room.enemies.length > 0);
        }
      }
    }
  });
});

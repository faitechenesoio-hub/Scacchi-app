import { useRef } from "react";
import { EnemyMark, HeroMark } from "@/components/ardesia/glyphs";
import { fileName, rankName } from "@/game/geom";
import { intentStrikeSquares, threatMap } from "@/game/intents";
import { isSelfCast, legalTargets } from "@/game/moves";
import type { Card, CombatState, Enemy } from "@/game/types";

type Props = {
  combat: CombatState;
  selected: Card | null;
  inspectId: string | null;
  onSquare: (x: number, y: number) => void;
  onInspect: (id: string) => void;
};

function foeAt(combat: CombatState, x: number, y: number): Enemy | undefined {
  return combat.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
}

export function Board({ combat, selected, inspectId, onSquare, onInspect }: Props) {
  const threats = threatMap(combat);
  const targets = selected && !isSelfCast(selected) ? legalTargets(combat, selected) : [];
  const moveMarks = new Set<string>();
  const strikeMarks = new Set<string>();
  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || !enemy.revealed || !enemy.intent) continue;
    if (enemy.intent.type === "move" || enemy.intent.type === "moveAttack") {
      moveMarks.add(`${enemy.intent.to.x},${enemy.intent.to.y}`);
    }
    if (inspectId === enemy.id) {
      for (const sq of intentStrikeSquares(enemy.intent)) strikeMarks.add(`${sq.x},${sq.y}`);
    }
  }

  const cells = [];
  for (let y = 0; y < combat.height; y++) {
    for (let x = 0; x < combat.width; x++) {
      const tile = combat.tiles[y * combat.width + x]!;
      const dark = (x + y) % 2 === 0;
      const key = `${x},${y}`;
      const target = targets.find((t) => t.x === x && t.y === y);
      const enemy = foeAt(combat, x, y);
      const heroHere = combat.hero.x === x && combat.hero.y === y;
      const threat = threats[key] ?? 0;
      const ring = target ? " ring-2 ring-inset ring-gold" : threat > 0 ? " ring-2 ring-inset ring-ember" : "";
      cells.push(
        <button
          key={key}
          type="button"
          data-cell="1"
          data-x={x}
          data-y={y}
          onClick={() => onSquare(x, y)}
          className={`relative aspect-square min-h-11 border border-line/70 ${dark ? "bg-tide" : "bg-cobalt"}${ring}`}
          aria-label={`${fileName(x)}${rankName(y, combat.height)}`}
        >
          {tile === "pillar" ? <span className="absolute inset-2 rounded-sm bg-panel-2" /> : null}
          {tile === "brazier" ? <span className="absolute inset-3 rounded-full bg-gold" /> : null}
          {tile === "exit" ? <span className="absolute inset-2 rounded-full border-2 border-gold" /> : null}
          {moveMarks.has(key) ? <span className="absolute inset-1 rounded-sm border border-dashed border-gold" /> : null}
          {strikeMarks.has(key) ? <span className="absolute inset-0 bg-ember/30" /> : null}
          {target && target.damage > 0 ? (
            <span className="absolute top-0.5 right-1 text-xs leading-none font-semibold text-gold">{target.damage}</span>
          ) : threat > 0 ? (
            <span className="absolute top-0.5 right-1 text-xs leading-none font-semibold text-ember">{threat}</span>
          ) : null}
          {enemy ? (
            <span
              className="absolute inset-1 flex flex-col items-center justify-center text-ember"
              onClick={(event) => {
                event.stopPropagation();
                if (target) onSquare(x, y);
                else onInspect(enemy.id);
              }}
              role="presentation"
            >
              <EnemyMark kind={enemy.kind} revealed={enemy.revealed} className="size-6" />
              <span className="text-xs leading-none text-ink">
                {enemy.hp}
                {enemy.shield > 0 ? `+${enemy.shield}` : ""}
              </span>
            </span>
          ) : null}
          {heroHere ? (
            <span className="pointer-events-none absolute inset-1 flex items-center justify-center text-gold">
              <HeroMark classId={combat.hero.classId} className="size-7" />
              <i
                className="absolute size-1.5 rounded-full bg-gold"
                style={{
                  transform: `translate(${combat.hero.facing.x * 10}px, ${combat.hero.facing.y * 10}px)`,
                }}
              />
            </span>
          ) : null}
        </button>,
      );
    }
  }

  const files = [];
  for (let x = 0; x < combat.width; x++) {
    files.push(
      <span key={`f${x}`} className="pb-1 text-center text-xs text-mist">
        {fileName(x)}
      </span>,
    );
  }

  return (
    <div
      className="grid w-full items-center gap-px"
      style={{ gridTemplateColumns: `1.25rem repeat(${combat.width}, minmax(0, 1fr))` }}
    >
      <span />
      {files}
      {Array.from({ length: combat.height }, (_, y) => (
        <span key={`r${y}`} className="pr-1 text-right text-xs text-mist">
          {rankName(y, combat.height)}
        </span>
      )).flatMap((label, y) => [label, ...cells.slice(y * combat.width, (y + 1) * combat.width)])}
    </div>
  );
}

/** Al rilascio, se il dito è su una casella, quella è il bersaglio della carta. */
export function useDropCell() {
  const armed = useRef<string | null>(null);
  return {
    arm(uid: string) {
      armed.current = uid;
    },
    release(clientX: number, clientY: number): { x: number; y: number } | null {
      armed.current = null;
      const el = document.elementFromPoint(clientX, clientY);
      const cell = el?.closest("[data-cell]");
      if (!cell) return null;
      const x = Number(cell.getAttribute("data-x"));
      const y = Number(cell.getAttribute("data-y"));
      if (Number.isNaN(x) || Number.isNaN(y)) return null;
      return { x, y };
    },
  };
}

import type { ReactNode } from "react";
import type { ClassId, EnemyKind, PieceKind } from "@/game/types";

type Props = { className?: string };

function Svg({ className, children }: Props & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="currentColor">
      {children}
    </svg>
  );
}

/** Segni geometrici dall'alto: niente illustrazione, solo la sagoma del pezzo. */
export function PieceMark({ kind, className }: { kind: PieceKind; className?: string }) {
  if (kind === "pawn") {
    return (
      <Svg className={className}>
        <circle cx="16" cy="11" r="5" />
        <path d="M10 26h12l-2-8H12z" />
      </Svg>
    );
  }
  if (kind === "rook") {
    return (
      <Svg className={className}>
        <path d="M7 6h4v4h3V6h4v4h3V6h4v20H7z" />
      </Svg>
    );
  }
  if (kind === "bishop") {
    return (
      <Svg className={className}>
        <path d="M16 3l9 22H7z" />
        <path d="M16 8v10" stroke="var(--color-night)" strokeWidth="2" fill="none" />
      </Svg>
    );
  }
  if (kind === "knight") {
    return (
      <Svg className={className}>
        <path d="M9 27h15v-3H12l2-4 8 1 2-6-3-2 1-4-4 1-3-4-2 5-4 2z" />
      </Svg>
    );
  }
  if (kind === "queen") {
    return (
      <Svg className={className}>
        <circle cx="6" cy="8" r="2" />
        <circle cx="16" cy="5" r="2" />
        <circle cx="26" cy="8" r="2" />
        <path d="M6 10l4 14h12l4-14-6 5-4-6-4 6z" />
      </Svg>
    );
  }
  if (kind === "king") {
    return (
      <Svg className={className}>
        <path d="M14 3h4v4h4v4h-4v3h7l-3 14H10l-3-14h7V11H10V7h4z" />
      </Svg>
    );
  }
  if (kind === "slash") {
    return (
      <Svg className={className}>
        <path d="M6 26L22 6h4L10 26z" />
      </Svg>
    );
  }
  if (kind === "bastion") {
    return (
      <Svg className={className}>
        <path d="M6 6h20v12c0 6-4 8-10 10C10 26 6 24 6 18z" />
      </Svg>
    );
  }
  if (kind === "reposition") {
    return (
      <Svg className={className}>
        <path d="M16 4l5 6h-3v5h-4v-5h-3zM8 17h5v3H8v4l-5-5 5-5v3zm16 0v-3l5 5-5 5v-4h-5v-3z" />
      </Svg>
    );
  }
  return (
    <Svg className={className}>
      <path d="M16 3l4 9h9l-7 6 3 10-9-6-9 6 3-10-7-6h9z" />
    </Svg>
  );
}

export function HeroMark({ classId, className }: { classId: ClassId; className?: string }) {
  const kind: PieceKind = classId === "siege" ? "rook" : classId === "arcane" ? "bishop" : "knight";
  return <PieceMark kind={kind} className={className} />;
}

export function EnemyMark({ kind, revealed, className }: { kind: EnemyKind; revealed: boolean; className?: string }) {
  if (kind === "mimic" && !revealed) {
    return (
      <Svg className={className}>
        <path d="M6 12h20v12H6z" />
        <path d="M8 12V9h16v3" fill="none" stroke="currentColor" strokeWidth="2" />
      </Svg>
    );
  }
  if (kind === "goblin") {
    return (
      <Svg className={className}>
        <path d="M8 20c0-8 3-12 8-12s8 4 8 12H8z" />
        <circle cx="12" cy="16" r="1.4" fill="var(--color-night)" />
        <circle cx="20" cy="16" r="1.4" fill="var(--color-night)" />
      </Svg>
    );
  }
  if (kind === "lancer") {
    return (
      <Svg className={className}>
        <path d="M15 3h2v22h-2zM10 8h12l-6 6z" />
      </Svg>
    );
  }
  if (kind === "gargoyle") {
    return (
      <Svg className={className}>
        <path d="M16 8l12 8-4 2-8-4-8 4-4-2zM12 20h8v6h-8z" />
      </Svg>
    );
  }
  if (kind === "cultist") {
    return (
      <Svg className={className}>
        <path d="M8 28l8-20 8 20z" />
        <circle cx="16" cy="18" r="2" fill="var(--color-night)" />
      </Svg>
    );
  }
  if (kind === "knight" || kind === "warden") {
    return (
      <Svg className={className}>
        <path d="M8 14h16v4H8zM10 18h12v8H10zM12 6h8v8h-8z" />
      </Svg>
    );
  }
  if (kind === "brazier") {
    return (
      <Svg className={className}>
        <path d="M16 4c4 4 6 7 6 11a6 6 0 1 1-12 0c0-4 2-7 6-11z" />
      </Svg>
    );
  }
  if (kind === "sentinel") {
    return (
      <Svg className={className}>
        <circle cx="16" cy="16" r="8" />
        <circle cx="16" cy="16" r="3" fill="var(--color-night)" />
      </Svg>
    );
  }
  return (
    <Svg className={className}>
      <path d="M8 14h16v10H8zM12 6h8l2 8H10zM15 2h2v4h-2z" />
    </Svg>
  );
}

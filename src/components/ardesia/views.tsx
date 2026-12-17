import type { ReactNode } from "react";
import { useRef } from "react";
import { Check, ChevronLeft, Heart, Shield, Volume2, VolumeX, Vibrate, Coins } from "lucide-react";
import { Board, useDropCell } from "@/components/ardesia/board";
import { useGame } from "@/components/ardesia/game-context";
import { EnemyMark, HeroMark, PieceMark } from "@/components/ardesia/glyphs";
import {
  ACTS,
  CLASSES,
  ENEMY_INFO,
  PIECE_NAME,
  PIECE_RULE,
  RELICS,
  SEAL_NAME,
  SEAL_RULE,
  classInfo,
  isDefensive,
  relicInfo,
} from "@/game/catalog";
import {
  acknowledge,
  applyUpgrade,
  buy,
  cancelUpgrade,
  chooseOffer,
  endTurn,
  enterNode,
  go,
  inspect,
  leaveShop,
  offerLabel,
  openPuzzle,
  playSelected,
  removeForGold,
  resolveEvent,
  retryPuzzle,
  selectCard,
  startRun,
  surrender,
  toggleSetting,
  undoPlay,
  collect,
} from "@/game/flow";
import { fileName, rankName } from "@/game/geom";
import { isSelfCast, legalTargets, selfCastPreview } from "@/game/moves";
import { PUZZLES } from "@/game/puzzles";
import type { Card, CombatState, Goal, Offer, PieceKind, Seal } from "@/game/types";

function Shell({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 bg-night px-3 pt-4 pb-8 text-ink">{children}</main>;
}

function Btn({
  children,
  onClick,
  tone = "panel",
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "gold" | "panel" | "ghost" | "ember";
  disabled?: boolean;
}) {
  const toneClass =
    tone === "gold"
      ? "bg-gold text-night"
      : tone === "ember"
        ? "bg-ember text-night"
        : tone === "ghost"
          ? "bg-transparent text-mist"
          : "border border-line bg-panel-2 text-ink";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-40 ${toneClass}`}
    >
      {children}
    </button>
  );
}

function Back({ screen, label }: { screen: "title" | "map" | "puzzles"; label: string }) {
  const { act } = useGame();
  return (
    <button type="button" onClick={() => act((s) => go(s, screen))} className="flex min-h-11 items-center gap-1 text-sm text-mist">
      <ChevronLeft className="size-4" />
      {label}
    </button>
  );
}

function Title() {
  const { state, act } = useGame();
  const solved = state.meta.puzzlesSolved.length;
  return (
    <Shell>
      <p className="text-xs tracking-widest text-gold uppercase">Puzzle roguelike</p>
      <h1 className="font-display text-5xl leading-none text-ink">Ardesia</h1>
      <p className="text-sm leading-relaxed text-mist">
        Scacchiera blu, pezzi medievali, stanze corte. Ogni carta è una mossa. I nemici dicono prima dove colpiranno.
      </p>
      <div className="grid grid-cols-3 gap-2 text-center text-xs text-mist">
        <div className="rounded-lg border border-line bg-panel p-2">
          <div className="font-display text-xl text-ink">{state.meta.wins}</div>
          vittorie
        </div>
        <div className="rounded-lg border border-line bg-panel p-2">
          <div className="font-display text-xl text-ink">{state.meta.bestAct}</div>
          piano record
        </div>
        <div className="rounded-lg border border-line bg-panel p-2">
          <div className="font-display text-xl text-ink">{solved}/30</div>
          puzzle
        </div>
      </div>
      <Btn tone="gold" onClick={() => act((s) => go(s, "class"))}>
        Nuova discesa
      </Btn>
      <Btn onClick={() => act((s) => go(s, "puzzles"))}>Sfide tattiche</Btn>
      <div className="grid grid-cols-2 gap-2">
        <Btn tone="ghost" onClick={() => act((s) => go(s, "howto"))}>
          Come si gioca
        </Btn>
        <Btn tone="ghost" onClick={() => act((s) => go(s, "codex"))}>
          Codex
        </Btn>
      </div>
      <div className="mt-auto flex gap-2">
        <Btn onClick={() => act((s) => toggleSetting(s, "muted"))}>
          <span className="inline-flex items-center gap-2">
            {state.settings.muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            {state.settings.muted ? "Audio off" : "Audio on"}
          </span>
        </Btn>
        <Btn onClick={() => act((s) => toggleSetting(s, "haptic"))}>
          <span className="inline-flex items-center gap-2">
            <Vibrate className="size-4" />
            {state.settings.haptic ? "Vibrazione" : "Senza vibrazione"}
          </span>
        </Btn>
      </div>
    </Shell>
  );
}

function Howto() {
  return (
    <Shell>
      <Back screen="title" label="Titolo" />
      <h2 className="font-display text-3xl">Come si gioca</h2>
      <ol className="flex flex-col gap-3 text-sm leading-relaxed text-mist">
        <li>1. Scegli una carta in basso, poi tocca la casella oro. Puoi anche trascinare la carta sulla casella.</li>
        <li>2. Pedone, Torre, Alfiere, Cavallo, Regina e Re si muovono come a scacchi e colpiscono il primo nemico sulla tratta. Il Cavallo salta. I pilastri chiudono le rette.</li>
        <li>3. Bastione non si muove: dà scudo. Se chiudi il turno con una carta difensiva, +2 scudo prima dei nemici.</li>
        <li>4. Ogni due carte nello stesso turno la successiva fa +1 danno. Il numero oro sulla casella è il danno previsto.</li>
        <li>5. Il bordo rosso è dove i nemici colpiranno se resti lì. Le intenzioni sono già fissate: se ti sposti, il colpo manca.</li>
        <li>6. Annulla ripristina le mosse di questo turno. Passa turno le chiude e fa agire i nemici.</li>
      </ol>
    </Shell>
  );
}

function Codex() {
  return (
    <Shell>
      <Back screen="title" label="Titolo" />
      <h2 className="font-display text-3xl">Codex</h2>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm text-gold">Pezzi</h3>
        {(Object.keys(PIECE_NAME) as PieceKind[]).map((kind) => (
          <article key={kind} className="flex gap-3 rounded-lg border border-line bg-panel p-3">
            <PieceMark kind={kind} className="size-8 shrink-0 text-gold" />
            <div>
              <h4 className="text-sm font-medium">{PIECE_NAME[kind]}</h4>
              <p className="text-xs leading-relaxed text-mist">{PIECE_RULE[kind]}</p>
            </div>
          </article>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm text-gold">Sigilli</h3>
        {(Object.keys(SEAL_NAME) as Seal[]).map((seal) => (
          <article key={seal} className="rounded-lg border border-line bg-panel p-3">
            <h4 className="text-sm font-medium">{SEAL_NAME[seal]}</h4>
            <p className="text-xs leading-relaxed text-mist">{SEAL_RULE[seal]}</p>
          </article>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm text-gold">Reliquie</h3>
        {RELICS.map((relic) => (
          <article key={relic.id} className="rounded-lg border border-line bg-panel p-3">
            <h4 className="text-sm font-medium">{relic.name}</h4>
            <p className="text-xs leading-relaxed text-mist">{relic.rule}</p>
          </article>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm text-gold">Nemici</h3>
        {ENEMY_INFO.map((enemy) => (
          <article key={enemy.kind} className="flex gap-3 rounded-lg border border-line bg-panel p-3">
            <EnemyMark kind={enemy.kind} revealed className="size-8 shrink-0 text-ember" />
            <div>
              <h4 className="text-sm font-medium">
                {enemy.name} · {enemy.hp} PV{enemy.armor ? ` · armatura ${enemy.armor}` : ""}
              </h4>
              <p className="text-xs leading-relaxed text-mist">{enemy.blurb}</p>
              <p className="text-xs text-ember">{enemy.tell}</p>
            </div>
          </article>
        ))}
      </section>
    </Shell>
  );
}

function ClassPick() {
  const { act } = useGame();
  return (
    <Shell>
      <Back screen="title" label="Titolo" />
      <h2 className="font-display text-3xl">Chi scende</h2>
      <p className="text-sm text-mist">Tre atti: Cortile Sommerso, Galleria della Torre, Cripta del Re. Sei stanze per piano.</p>
      {CLASSES.map((hero) => (
        <article key={hero.id} className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
          <div className="flex items-center gap-3">
            <HeroMark classId={hero.id} className="size-10 text-gold" />
            <div>
              <h3 className="font-display text-xl">{hero.name}</h3>
              <p className="text-xs text-mist">{hero.epithet}</p>
            </div>
          </div>
          <p className="text-sm text-mist">{hero.blurb}</p>
          <p className="text-xs text-cyan">
            {hero.maxHp} PV · scudo base {hero.baseShield}. {hero.perk}
          </p>
          <Btn tone="gold" onClick={() => act((s) => startRun(s, hero.id))}>
            Scendi come {hero.name}
          </Btn>
        </article>
      ))}
    </Shell>
  );
}

function MapScreen() {
  const { state, act } = useGame();
  const run = state.run;
  if (!run) return <Title />;
  const actDef = run.acts[run.act - 1]!;
  const info = classInfo(run.classId);
  return (
    <Shell>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs text-gold">
            Piano {run.act} · {ACTS[run.act - 1]!.name}
          </p>
          <h2 className="font-display text-3xl">{actDef.name}</h2>
          <p className="text-sm text-mist">{actDef.epithet}</p>
        </div>
        <HeroMark classId={run.classId} className="size-10 text-gold" />
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="inline-flex items-center gap-1 text-ember">
          <Heart className="size-4" /> {run.hp}/{run.maxHp}
        </span>
        <span className="inline-flex items-center gap-1 text-cyan">
          <Shield className="size-4" /> {run.baseShield}
        </span>
        <span className="inline-flex items-center gap-1 text-gold">
          <Coins className="size-4" /> {run.gold}
        </span>
      </div>
      <p className="text-xs text-mist">
        {info.name}
        {run.relics.length ? ` · ${run.relics.map((id) => relicInfo(id).name).join(", ")}` : ""}
      </p>
      <ol className="flex flex-col gap-2">
        {actDef.nodes.map((node, index) => {
          const current = index === run.node;
          const done = index < run.node;
          return (
            <li
              key={`${node.kind}-${index}`}
              className={`rounded-lg border p-3 ${current ? "border-gold bg-panel" : "border-line bg-panel"} ${done ? "opacity-50" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs tracking-wide text-mist uppercase">{node.kind === "combat" ? "Scontro" : node.kind === "elite" ? "Élite" : node.kind === "boss" ? "Boss" : node.kind === "shop" ? "Negozio" : "Evento"}</p>
                  <h3 className="text-sm font-medium">{node.name}</h3>
                  <p className="text-xs text-mist">{node.blurb}</p>
                </div>
                {current ? (
                  <Btn tone="gold" onClick={() => act((s) => enterNode(s))}>
                    Entra
                  </Btn>
                ) : done ? (
                  <Check className="size-4 text-gold" />
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <Btn tone="ghost" onClick={() => act((s) => surrender(s))}>
        Abbandona la discesa
      </Btn>
    </Shell>
  );
}

function goalText(goal: Goal, combat: CombatState): string {
  if (goal.type === "clear") return "Sgombera la stanza.";
  if (goal.type === "reach") return `Raggiungi ${fileName(goal.x)}${rankName(goal.y, combat.height)}.`;
  if (goal.type === "survive") return `Resisti ${goal.turns} fasi nemiche. Ora: ${combat.phasesSurvived}.`;
  return "Abbatti il bersaglio segnato.";
}

function HandCard({ card }: { card: Card }) {
  const { state, act } = useGame();
  const drop = useDropCell();
  const before = useRef(false);
  const selected = state.selectedCard === card.uid;
  return (
    <button
      type="button"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        before.current = selected;
        drop.arm(card.uid);
      }}
      onPointerUp={(event) => {
        const cell = drop.release(event.clientX, event.clientY);
        const replay = before.current;
        act((s) => {
          const armed = { ...s, selectedCard: card.uid };
          if (cell) return playSelected(armed, cell);
          if (replay && isSelfCast(card)) return playSelected(armed);
          return selectCard(armed, card.uid);
        });
      }}
      className={`flex w-24 shrink-0 touch-none flex-col gap-1 rounded-lg border p-2 text-left ${selected ? "border-gold bg-panel-2" : "border-line bg-panel"}`}
    >
      <PieceMark kind={card.kind} className="size-7 text-gold" />
      <span className="text-xs font-medium">{PIECE_NAME[card.kind]}</span>
      {card.seals.map((seal) => (
        <span key={seal} className="text-xs text-cyan">
          {SEAL_NAME[seal]}
        </span>
      ))}
    </button>
  );
}

function Combat() {
  const { state, act, showIdea, setShowIdea } = useGame();
  const combat = state.combat;
  if (!combat) return <Title />;
  const selected = combat.hand.find((c) => c.uid === state.selectedCard) ?? null;
  const bonusUnit = combat.relics.includes("comboSeal") ? 2 : 1;
  const nextBonus = Math.floor(combat.playsThisTurn / 2) * bonusUnit;
  const self = selected && isSelfCast(selected);
  const inspected = combat.enemies.find((e) => e.id === state.inspectId && e.hp > 0);
  return (
    <Shell>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1 text-ember">
          <Heart className="size-4" /> {combat.hero.hp}/{combat.hero.maxHp}
        </span>
        <span className="inline-flex items-center gap-1 text-cyan">
          <Shield className="size-4" /> {combat.hero.shield}
        </span>
        {state.run ? (
          <span className="inline-flex items-center gap-1 text-gold">
            <Coins className="size-4" /> {state.run.gold}
          </span>
        ) : null}
        <span className="text-mist">Turno {combat.turn}</span>
        <span className="text-gold">Combo +{nextBonus}</span>
      </header>
      <div>
        <h2 className="font-display text-2xl leading-tight">{combat.title}</h2>
        <p className="text-xs text-mist">
          {goalText(combat.goal, combat)}
          {combat.maxTurns ? ` Entro ${combat.maxTurns} turni.` : ""}
          {combat.maxPlays ? ` Carte massime: ${combat.maxPlays}.` : ""}
        </p>
      </div>
      <Board
        combat={combat}
        selected={selected}
        inspectId={state.inspectId}
        onSquare={(x, y) => act((s) => playSelected(s, { x, y }))}
        onInspect={(id) => act((s) => inspect(s, s.inspectId === id ? null : id))}
      />
      {selected ? (
        <p className="text-xs leading-relaxed text-mist">
          {PIECE_RULE[selected.kind]}
          {self ? ` Scudo immediato: ${selfCastPreview(combat, selected)}.` : ""}
          {legalTargets(combat, selected).length === 0 && !self ? " Nessuna casella legale." : ""}
        </p>
      ) : (
        <p className="text-xs text-mist">Caselle oro: mosse. Numero rosso: danno nemico se resti lì. Tratteggio: dove si sposteranno.</p>
      )}
      {combat.lastCard && isDefensive(combat.lastCard) && combat.phase === "player" ? (
        <p className="text-xs text-cyan">Se passi ora, chiusura difensiva: +2 scudo.</p>
      ) : null}
      <ul className="flex flex-col gap-1">
        {combat.enemies
          .filter((e) => e.hp > 0)
          .map((enemy) => (
            <li key={enemy.id}>
              <button
                type="button"
                onClick={() => act((s) => inspect(s, s.inspectId === enemy.id ? null : enemy.id))}
                className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-xs ${state.inspectId === enemy.id ? "border-ember" : "border-line"}`}
              >
                <EnemyMark kind={enemy.kind} revealed={enemy.revealed} className="size-5 text-ember" />
                <span className="text-ink">{enemy.revealed ? enemy.name : "Forziere"}</span>
                <span className="text-mist">
                  {enemy.hp}/{enemy.maxHp}
                  {enemy.armor ? ` · arm ${enemy.armor}` : ""}
                  {enemy.shield ? ` · scudo ${enemy.shield}` : ""}
                </span>
                <span className="ml-auto text-ember">{enemy.revealed ? (enemy.intent?.label ?? "—") : "chiuso"}</span>
              </button>
            </li>
          ))}
      </ul>
      {inspected && inspected.revealed && inspected.intent ? (
        <p className="text-xs text-mist">
          Intenzione bloccata: {inspected.intent.label}. Tocca di nuovo per chiudere l’area evidenziata.
        </p>
      ) : null}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {combat.hand.map((card) => (
          <HandCard key={card.uid} card={card} />
        ))}
        {combat.hand.length === 0 ? <p className="text-sm text-mist">Mano vuota. Passa il turno per pescare.</p> : null}
      </div>
      <p className="text-xs text-mist">
        Mazzo {combat.draw.length} · scarti {combat.discard.length} · carte giocate {combat.playsThisTurn}
      </p>
      <div className="flex flex-wrap gap-2">
        {self ? (
          <Btn tone="gold" onClick={() => act((s) => playSelected(s))}>
            Gioca {PIECE_NAME[selected.kind]}
          </Btn>
        ) : null}
        <Btn onClick={() => act((s) => undoPlay(s))} disabled={combat.undo.length === 0 || combat.phase === "won"}>
          Annulla
        </Btn>
        <Btn tone="gold" onClick={() => act((s) => endTurn(s))} disabled={combat.phase !== "player"}>
          Passa turno
        </Btn>
        <Btn tone="ghost" onClick={() => act((s) => surrender(s))}>
          Ritirati
        </Btn>
      </div>
      {combat.mode === "puzzle" ? (
        <div className="rounded-lg border border-line bg-panel p-3 text-xs text-mist">
          <p>{combat.hint}</p>
          <button type="button" className="mt-2 min-h-11 text-gold" onClick={() => setShowIdea(!showIdea)}>
            {showIdea ? "Nascondi l’idea" : "Mostra l’idea"}
          </button>
          {showIdea ? <p className="mt-1 text-ink">{combat.idea}</p> : null}
        </div>
      ) : null}
      <ul className="flex flex-col gap-1 text-xs text-mist">
        {combat.feed.slice(-3).map((line, index) => (
          <li key={`${line}-${index}`}>{line}</li>
        ))}
      </ul>
      {combat.phase === "won" ? (
        <Btn tone="gold" onClick={() => act((s) => collect(s))}>
          {combat.mode === "puzzle" ? "Puzzle risolto" : "Raccogli la ricompensa"}
        </Btn>
      ) : null}
      {combat.phase === "lost" ? (
        <div className="rounded-lg border border-ember bg-panel p-3">
          <p className="text-sm">{combat.loss || "Sconfitta."}</p>
          <div className="mt-2 flex gap-2">
            {combat.mode === "puzzle" ? (
              <Btn onClick={() => act((s) => retryPuzzle(s))}>Riprova</Btn>
            ) : null}
            <Btn tone="ember" onClick={() => act((s) => surrender(s))}>
              Chiudi
            </Btn>
          </div>
        </div>
      ) : null}
      {combat.hero.hp <= 0 && combat.phase === "player" ? (
        <p className="text-sm text-ember">Sei a terra. Annulla l’ultima carta, oppure passa il turno per chiudere.</p>
      ) : null}
    </Shell>
  );
}

function offerDetail(offer: Offer): string {
  if (offer.kind === "card") return `${PIECE_NAME[offer.card.kind]}. ${PIECE_RULE[offer.card.kind]}`;
  if (offer.kind === "heal") return `Recuperi ${offer.amount} punti vita, senza superare il massimo.`;
  if (offer.kind === "gold") return `+${offer.amount} monete.`;
  if (offer.kind === "relic") return relicInfo(offer.relic).rule;
  return `${SEAL_NAME[offer.seal]}. ${SEAL_RULE[offer.seal]} Poi scegli la carta. Se nessuna la accetta, +3 PV.`;
}

function Reward() {
  const { state, act } = useGame();
  return (
    <Shell>
      <p className="text-xs text-gold">+{state.pendingGold} monete</p>
      <h2 className="font-display text-3xl">Scegli una ricompensa</h2>
      {state.offers.map((offer) => (
        <article key={offer.id} className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
          <h3 className="text-sm font-medium">{offerLabel(offer)}</h3>
          <p className="text-xs leading-relaxed text-mist">{offerDetail(offer)}</p>
          <Btn tone="gold" onClick={() => act((s) => chooseOffer(s, offer.id))}>
            Prendi
          </Btn>
        </article>
      ))}
    </Shell>
  );
}

function Upgrade() {
  const { state, act } = useGame();
  const seal = state.pendingSeal;
  const run = state.run;
  if (!seal || !run) return <Title />;
  const cards = run.deck.filter((c) => c.seals.length < 2 && !c.seals.includes(seal));
  return (
    <Shell>
      <h2 className="font-display text-3xl">Sigillo</h2>
      <p className="text-sm text-mist">
        {SEAL_NAME[seal]}. {SEAL_RULE[seal]} Massimo due sigilli diversi per carta.
      </p>
      {cards.map((card) => (
        <button
          key={card.uid}
          type="button"
          onClick={() => act((s) => applyUpgrade(s, card.uid))}
          className="flex min-h-11 items-center gap-3 rounded-lg border border-line bg-panel p-3 text-left"
        >
          <PieceMark kind={card.kind} className="size-7 text-gold" />
          <span>
            <span className="block text-sm">{PIECE_NAME[card.kind]}</span>
            <span className="block text-xs text-mist">{card.seals.map((s) => SEAL_NAME[s]).join(" · ") || "Nessun sigillo"}</span>
          </span>
        </button>
      ))}
      <Btn tone="ghost" onClick={() => act((s) => cancelUpgrade(s))}>
        Indietro
      </Btn>
    </Shell>
  );
}

function Shop() {
  const { state, act } = useGame();
  const run = state.run;
  if (!run) return <Title />;
  return (
    <Shell>
      <h2 className="font-display text-3xl">Banco</h2>
      <p className="inline-flex items-center gap-1 text-gold">
        <Coins className="size-4" /> {run.gold} monete
      </p>
      {state.shopItems.map((item) => {
        const seal = item.offer.kind === "upgrade" ? item.offer.seal : null;
        const blocked =
          seal !== null && !run.deck.some((c) => c.seals.length < 2 && !c.seals.includes(seal));
        return (
          <article key={item.id} className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
            <h3 className="text-sm font-medium">
              {offerLabel(item.offer)} · {item.cost}
            </h3>
            <p className="text-xs text-mist">{offerDetail(item.offer)}</p>
            <Btn
              tone="gold"
              disabled={item.sold || blocked || run.gold < item.cost}
              onClick={() => act((s) => buy(s, item.id))}
            >
              {item.sold ? "Venduto" : blocked ? "Nessuna carta lo accetta" : "Compra"}
            </Btn>
          </article>
        );
      })}
      {run.deck.length > 6 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm">Rimuovi una carta dal mazzo · 12</h3>
          {run.deck.map((card) => (
            <button
              key={card.uid}
              type="button"
              disabled={run.gold < 12}
              onClick={() => act((s) => removeForGold(s, card.uid))}
              className="min-h-11 rounded-lg border border-line px-3 text-left text-sm disabled:opacity-40"
            >
              {PIECE_NAME[card.kind]}
              {card.seals.length ? ` · ${card.seals.map((seal) => SEAL_NAME[seal]).join(", ")}` : ""}
            </button>
          ))}
        </section>
      ) : (
        <p className="text-xs text-mist">Il mazzo ha già 6 carte o meno: non puoi sfoltirlo.</p>
      )}
      <Btn onClick={() => act((s) => leaveShop(s))}>Lascia il banco</Btn>
    </Shell>
  );
}

function EventScreen() {
  const { state, act } = useGame();
  const run = state.run;
  if (!run) return <Title />;
  const node = run.acts[run.act - 1]!.nodes[run.node]!;
  const variant = state.eventVariant;
  return (
    <Shell>
      <p className="text-xs text-gold">{node.name}</p>
      <h2 className="font-display text-3xl">
        {variant === 0 ? "Altare del sangue" : variant === 1 ? "Incudine" : variant === 2 ? "Lanterna calma" : "Scriba"}
      </h2>
      {variant === 0 ? (
        <>
          <p className="text-sm text-mist">Perdi 3 punti vita (resti almeno a 1) e ricevi una reliquia che non hai già.</p>
          <Btn tone="ember" onClick={() => act((s) => resolveEvent(s, "blood"))}>
            Offri sangue
          </Btn>
        </>
      ) : null}
      {variant === 1 ? (
        <>
          <p className="text-sm text-mist">Un sigillo a caso su una carta che può ancora tenerlo. Se nessuna può, +3 PV.</p>
          <Btn tone="gold" onClick={() => act((s) => resolveEvent(s, "anvil"))}>
            Metti sull’incudine
          </Btn>
        </>
      ) : null}
      {variant === 2 ? (
        <>
          <p className="text-sm text-mist">+5 punti vita e 10 monete.</p>
          <Btn tone="gold" onClick={() => act((s) => resolveEvent(s, "heal"))}>
            Riposa
          </Btn>
        </>
      ) : null}
      {variant === 3 ? (
        <>
          <p className="text-sm text-mist">Copia una carta, oppure — se il mazzo ha più di 6 carte — bruciane una per 18 monete.</p>
          {run.deck.map((card) => (
            <div key={card.uid} className="flex gap-2">
              <Btn onClick={() => act((s) => resolveEvent(s, { copy: card.uid }))}>Copia {PIECE_NAME[card.kind]}</Btn>
              {run.deck.length > 6 ? (
                <Btn tone="ghost" onClick={() => act((s) => resolveEvent(s, { purge: card.uid }))}>
                  Brucia
                </Btn>
              ) : null}
            </div>
          ))}
        </>
      ) : null}
    </Shell>
  );
}

function Puzzles() {
  const { state, act } = useGame();
  return (
    <Shell>
      <Back screen="title" label="Titolo" />
      <h2 className="font-display text-3xl">Trenta sfide</h2>
      <p className="text-sm text-mist">Mano fissa, disposizione fissa. La soluzione è una sequenza corta: ordine e casella.</p>
      <ol className="flex flex-col gap-2">
        {PUZZLES.map((puzzle) => {
          const solved = state.meta.puzzlesSolved.includes(puzzle.id);
          return (
            <li key={puzzle.id}>
              <button
                type="button"
                onClick={() => act((s) => openPuzzle(s, puzzle.id))}
                className="flex w-full min-h-11 items-center gap-3 rounded-lg border border-line bg-panel p-3 text-left"
              >
                <span className="w-8 font-display text-gold">{String(puzzle.id).padStart(2, "0")}</span>
                <span className="flex-1">
                  <span className="block text-sm">{puzzle.title}</span>
                  <span className="block text-xs text-mist">{puzzle.blurb}</span>
                </span>
                <span className="text-xs text-gold">Liv. {puzzle.difficulty}</span>
                {solved ? <Check className="size-4 text-gold" /> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </Shell>
  );
}

function PuzzleEnd() {
  const { state, act } = useGame();
  const combat = state.combat;
  return (
    <Shell>
      <h2 className="font-display text-3xl">{state.puzzleWon ? "Risolto" : "Non ancora"}</h2>
      <p className="text-sm text-mist">{combat?.title}</p>
      {state.puzzleWon && combat?.idea ? <p className="text-sm">{combat.idea}</p> : null}
      {!state.puzzleWon ? <p className="text-sm text-mist">La stanza è ancora in piedi. Puoi rientrare con la stessa mano.</p> : null}
      <div className="flex gap-2">
        {combat?.puzzleId ? <Btn onClick={() => act((s) => retryPuzzle(s))}>Riprova</Btn> : null}
        <Btn tone="gold" onClick={() => act((s) => acknowledge(s))}>
          Elenco
        </Btn>
      </div>
    </Shell>
  );
}

function Victory() {
  const { state, act } = useGame();
  return (
    <Shell>
      <p className="text-xs tracking-widest text-gold uppercase">Cripta aperta</p>
      <h2 className="font-display text-4xl">La corona resta vuota</h2>
      <p className="text-sm text-mist">Tre piani. Stanze chiuse: {state.run?.roomsCleared ?? state.meta.bestAct}. Uccisioni di questa discesa: {state.run?.kills ?? 0}.</p>
      <Btn tone="gold" onClick={() => act((s) => acknowledge(s))}>
        Torna in superficie
      </Btn>
    </Shell>
  );
}

function Defeat() {
  const { state, act } = useGame();
  return (
    <Shell>
      <h2 className="font-display text-4xl">La scacchiera ti tiene</h2>
      <p className="text-sm text-mist">Sconfitte registrate: {state.meta.losses}. Il record di piano resta {state.meta.bestAct}.</p>
      <Btn tone="gold" onClick={() => act((s) => acknowledge(s))}>
        Titolo
      </Btn>
    </Shell>
  );
}

export function Screen() {
  const { state } = useGame();
  if (state.screen === "howto") return <Howto />;
  if (state.screen === "codex") return <Codex />;
  if (state.screen === "class") return <ClassPick />;
  if (state.screen === "map") return <MapScreen />;
  if (state.screen === "combat") return <Combat />;
  if (state.screen === "reward") return <Reward />;
  if (state.screen === "upgrade") return <Upgrade />;
  if (state.screen === "shop") return <Shop />;
  if (state.screen === "event") return <EventScreen />;
  if (state.screen === "puzzles") return <Puzzles />;
  if (state.screen === "puzzle-end") return <PuzzleEnd />;
  if (state.screen === "victory") return <Victory />;
  if (state.screen === "defeat") return <Defeat />;
  return <Title />;
}

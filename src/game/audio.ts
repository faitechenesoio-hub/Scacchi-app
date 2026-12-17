/**
 * Suoni sintetizzati (niente file). Il contesto parte solo dentro un gesto,
 * altrimenti i browser mobili restano muti.
 */

type Kind = "tap" | "slide" | "leap" | "hit" | "shield" | "combo" | "win" | "lose" | "undo";

let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!ctx) ctx = new AC({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume();
}

export function resumeAudio(): void {
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number): void {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(48, slideTo), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  osc.onended = () => {
    osc.disconnect();
    amp.disconnect();
  };
}

export function playSfx(kind: Kind): void {
  unlockAudio();
  if (kind === "tap") tone(520, 0.06, "triangle", 0.04);
  else if (kind === "slide") {
    tone(180, 0.16, "sawtooth", 0.035, 90);
    tone(360, 0.12, "triangle", 0.03, 220);
  } else if (kind === "leap") {
    tone(240, 0.08, "square", 0.03, 480);
    tone(720, 0.1, "triangle", 0.04, 360);
  } else if (kind === "hit") {
    tone(140, 0.12, "square", 0.05, 60);
    tone(90, 0.18, "triangle", 0.04);
  } else if (kind === "shield") tone(640, 0.14, "sine", 0.05, 880);
  else if (kind === "combo") {
    tone(523, 0.08, "triangle", 0.05);
    tone(659, 0.1, "triangle", 0.045);
    tone(784, 0.14, "triangle", 0.04);
  } else if (kind === "win") {
    tone(392, 0.12, "triangle", 0.05);
    tone(523, 0.14, "triangle", 0.05);
    tone(784, 0.22, "triangle", 0.045);
  } else if (kind === "lose") tone(196, 0.28, "sine", 0.05, 70);
  else tone(300, 0.08, "triangle", 0.035, 180);
}

export function buzz(ms: number): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(ms);
  }
}

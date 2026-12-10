"use client";

let ctx: AudioContext | null = null;

/** Call from a user gesture (a tap) once; browsers block audio until then. */
export function enableChime(): boolean {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    void ctx.resume();
    return true;
  } catch {
    return false;
  }
}

/** A friendly two-note "ka-ching" so a seller hears every payment land. */
export function playChime() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  [[880, 0], [1318.5, 0.14]].forEach(([freq, delay]) => {
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + delay);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.55);
    osc.connect(gain).connect(ctx!.destination);
    osc.start(t0 + delay);
    osc.stop(t0 + delay + 0.6);
  });
  if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
}

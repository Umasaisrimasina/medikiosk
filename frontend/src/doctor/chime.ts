/** Alert chime synthesised with the Web Audio API (no audio file needed). */
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

/** Call from a click handler so browsers allow sound. */
export function unlockAudio(): void {
  void context()?.resume();
}

/** Play a two-note chime. Resolves false when the browser still blocks audio. */
export async function chime(): Promise<boolean> {
  const c = context();
  if (!c) return false;
  if (c.state === "suspended") await c.resume().catch(() => undefined);
  if (c.state !== "running") return false;
  [880, 660, 880].forEach((freq, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    const start = c.currentTime + i * 0.22;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
  return true;
}

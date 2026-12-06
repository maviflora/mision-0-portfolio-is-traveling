/** Efectos de TV sintetizados (sin archivos de audio). Hay que crearlo dentro de un gesto del usuario. */
let ctx: AudioContext | null = null;

export function unlockSfx(): void {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

function noise(seconds: number): AudioBufferSourceNode | null {
  if (!ctx) return null;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

/** Ráfaga de estática entrecortada. */
export function glitchSfx(seconds = 0.9): void {
  if (!ctx) return;
  const src = noise(seconds);
  if (!src) return;
  const gain = ctx.createGain();
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass';
  filt.frequency.value = 2200;
  src.connect(filt).connect(gain).connect(ctx.destination);
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0, t);
  for (let i = 0; i < 12; i++) {
    gain.gain.setValueAtTime(Math.random() * 0.25, t + (i / 12) * seconds);
  }
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  src.start(t);
}

/** "Piuuu" de tubo apagándose. */
export function tvOffSfx(): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1800, t);
  osc.frequency.exponentialRampToValueAtTime(40, t + 0.55);
  gain.gain.setValueAtTime(0.28, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.65);
}

/** Encendido: golpecito + zumbido ascendente. */
export function tvOnSfx(): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(60, t);
  osc.frequency.exponentialRampToValueAtTime(1400, t + 0.35);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.2, t + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.55);
  const n = noise(0.18);
  if (n) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(g).connect(ctx.destination);
    n.start(t);
  }
}

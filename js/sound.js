// Every sound is made here, so there are no files to load.
let ctx, out, noise, vol = 0.6;
export function wake() {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createGain(); out.gain.value = vol; const c = ctx.createDynamicsCompressor(); out.connect(c); c.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export const volume = (v) => { if (v !== undefined) { vol = v; if (out) out.gain.value = v; } return vol; };
function env(g, at, dur) { const n = ctx.createGain(); n.gain.setValueAtTime(g, at); n.gain.exponentialRampToValueAtTime(0.0001, at + dur); n.connect(out); return n; }
function hiss(g, dur, type, f, q = 1, wait = 0) { const t = ctx.currentTime + wait, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(env(g, t, dur)); s.start(t, Math.random() * 0.5, dur + 0.05); }
function tone(g, dur, f0, f1, type = 'sine', wait = 0) { const t = ctx.currentTime + wait, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); o.connect(env(g, t, dur)); o.start(t); o.stop(t + dur + 0.02); }
const S = {
  shot0() { hiss(0.32, 0.09, 'lowpass', 2600); tone(0.3, 0.08, 230, 70, 'square'); },
  shot1() { hiss(0.7, 0.28, 'lowpass', 1500); tone(0.6, 0.2, 150, 38, 'triangle'); },
  shot2() { hiss(0.5, 0.22, 'highpass', 900); tone(0.5, 0.3, 700, 60, 'sawtooth'); },
  hit() { tone(0.16, 0.05, 1500, 1100, 'triangle'); }, crit() { tone(0.22, 0.09, 2100, 2600, 'triangle'); },
  smash() { hiss(0.36, 0.16, 'bandpass', 2400, 0.8); for (let i = 0; i < 5; i++) tone(0.1, 0.1 + Math.random() * 0.12, 1700 + Math.random() * 2600, 1200, 'triangle', i * 0.022); },
  smashBig() { hiss(0.7, 0.45, 'lowpass', 1300); tone(0.6, 0.4, 120, 34); for (let i = 0; i < 9; i++) tone(0.12, 0.2, 900 + Math.random() * 2300, 600, 'triangle', i * 0.035); },
  gold() { [988, 1319, 1568, 1976].forEach((f, i) => tone(0.2, 0.22, f, f, 'triangle', i * 0.07)); },
  struck() { tone(0.5, 0.2, 170, 60, 'sawtooth'); hiss(0.3, 0.12, 'lowpass', 700); },
  taken() { tone(0.3, 0.16, 420, 180, 'square'); hiss(0.25, 0.12, 'highpass', 1200); },
  duck() { hiss(0.1, 0.12, 'bandpass', 600); }, aim() { tone(0.12, 0.5, 300, 620, 'triangle'); }, stage() { hiss(0.2, 0.08, 'bandpass', 1500, 2); tone(0.25, 0.5, 523, 523, 'triangle', 0.1); tone(0.25, 0.7, 784, 784, 'triangle', 0.22); },
  spit() { tone(0.16, 0.12, 500, 1000, 'square'); },
  wave() { tone(0.25, 0.5, 392, 392, 'triangle'); tone(0.25, 0.7, 587, 587, 'triangle', 0.13); }, beep() { tone(0.2, 0.1, 660, 660, 'square'); }, go() { tone(0.25, 0.35, 1320, 1320, 'square'); },
  end() { [784, 659, 523, 392].forEach((f, i) => tone(0.25, 0.4, f, f, 'triangle', i * 0.14)); }, win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(0.25, 0.45, f, f, 'triangle', i * 0.11)); },
};
export function sfx(name) { if (ctx && ctx.state === 'running' && vol > 0) S[name]?.(); }

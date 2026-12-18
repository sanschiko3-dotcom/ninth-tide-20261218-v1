// Lanterns of the Ninth Tide — all sound is synthesised in code (WebAudio),
// so the game ships with no audio files and makes no network request.

let audioCtx = null;
let soundOn = true;

function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!soundOn) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

const Sfx = {
  playCard() { tone(520, 0.12, "triangle", 0.07, 780); },
  strike() { tone(180, 0.18, "sawtooth", 0.06, 70); tone(880, 0.08, "square", 0.03); },
  guard() { tone(330, 0.2, "sine", 0.08, 440); },
  mend() { tone(523, 0.25, "sine", 0.07); setTimeout(() => tone(784, 0.3, "sine", 0.06), 90); },
  venom() { tone(240, 0.3, "sine", 0.06, 140); },
  draw() { tone(660, 0.09, "triangle", 0.05, 990); },
  hurt() { tone(140, 0.22, "sawtooth", 0.07, 80); },
  endTurn() { tone(392, 0.15, "triangle", 0.06, 294); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, "triangle", 0.08), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, "sine", 0.08), i * 160)); },
  coin() { tone(1180, 0.1, "square", 0.04); setTimeout(() => tone(1560, 0.14, "square", 0.04), 70); },
  denied() { tone(160, 0.12, "square", 0.05); },
};

function toggleSound() {
  soundOn = !soundOn;
  return soundOn;
}

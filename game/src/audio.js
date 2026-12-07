// Golden Hour Cup — every sound is synthesized with WebAudio: the whistle,
// the thump of a boot, the swell of the crowd. No audio files, no network,
// and nothing plays until the player first presses a key.

export function makeAudio() {
  return { ctx: null, muted: false, cheerGain: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    return audio.ctx;
  } catch {
    return null;
  }
}

function tone(audio, freq, dur, type, vol, when) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst(audio, dur, vol, filterFreq) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

/** The referee's whistle: one short blast, or three for full time. */
export function playWhistle(audio, blasts) {
  const n = blasts || 1;
  for (let i = 0; i < n; i += 1) {
    tone(audio, 2350, 0.32, 'square', 0.05, i * 0.42);
    tone(audio, 2480, 0.32, 'square', 0.035, i * 0.42);
  }
}

/** A boot on the ball: a low thump, harder for a power shot. */
export function playKick(audio, power) {
  noiseBurst(audio, 0.09, power ? 0.5 : 0.3, 320);
  tone(audio, power ? 120 : 150, 0.1, 'sine', power ? 0.4 : 0.25);
}

/** The crowd: a swell of noise that rises with the meter. */
export function playCheer(audio, strength) {
  noiseBurst(audio, 1.6, 0.12 + 0.3 * strength, 750);
  noiseBurst(audio, 2.4, 0.08 + 0.2 * strength, 1400);
}

/** A soft click for menus and the pause key. */
export function playClick(audio) {
  tone(audio, 660, 0.06, 'triangle', 0.12);
}

// audio.js — every sound in Verdant Acres is a small WebAudio oscillator
// phrase. No audio files, no network: the garden hums from pure tones.

let ctx = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

// A gentle pentatonic walk that loops quietly under the garden.
const MELODY = [523, 587, 659, 784, 880, 784, 659, 587, 523, 440, 523, 659];

export function setMuted(value) {
  muted = value;
  if (muted) stopMusic();
  else startMusic();
}

export function isMuted() {
  return muted;
}

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, lowFreq) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowFreq;
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
}

export const sfx = {
  plant() {
    tone(330, 0.12, "triangle", 0.16);
    tone(494, 0.14, "triangle", 0.12, 0.07);
  },
  water() {
    noiseBurst(0.35, 0.12, 1200);
    tone(880, 0.2, "sine", 0.05, 0, 440);
  },
  harvest() {
    tone(523, 0.1, "triangle", 0.18);
    tone(659, 0.1, "triangle", 0.18, 0.08);
    tone(784, 0.18, "triangle", 0.2, 0.16);
  },
  coin() {
    tone(988, 0.09, "sine", 0.16);
    tone(1319, 0.16, "sine", 0.16, 0.07);
  },
  buy() {
    tone(392, 0.1, "square", 0.08);
    tone(523, 0.14, "square", 0.08, 0.08);
  },
  error() {
    tone(160, 0.16, "sawtooth", 0.1, 0, 110);
  },
  endDay() {
    tone(392, 0.25, "sine", 0.14);
    tone(330, 0.25, "sine", 0.14, 0.18);
    tone(262, 0.4, "sine", 0.14, 0.36);
  },
  newSeason() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", 0.14, i * 0.12));
  },
  wither() {
    tone(220, 0.3, "sawtooth", 0.07, 0, 130);
  },
  click() {
    tone(660, 0.06, "square", 0.06);
  },
};

export function startMusic() {
  if (muted || musicTimer) return;
  musicTimer = setInterval(() => {
    if (muted) return;
    const note = MELODY[musicStep % MELODY.length];
    tone(note, 0.9, "sine", 0.035);
    tone(note / 2, 1.2, "triangle", 0.02);
    musicStep++;
  }, 620);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

// First user gesture unlocks audio in the browser.
export function unlockAudio() {
  audioContext();
  startMusic();
}

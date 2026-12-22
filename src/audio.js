// Every sound is synthesised with Web Audio, so the game ships no audio files.

let context;
let master;
let enabled = true;
const lastPlayed = {};

/** Must run inside a user gesture: iOS keeps audio locked until then. */
export function unlockAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  if (!context) {
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  }
  if (context.state !== 'running') context.resume().catch(() => {});
}

export function setSoundEnabled(value) {
  enabled = value;
}

function tone(frequency, { type = 'sine', volume = 0.3, duration = 0.2, delay = 0, slideTo } = {}) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function noise({ volume = 0.3, duration = 0.1, frequency = 1000, slideTo }) {
  const start = context.currentTime;
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(frequency, start);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(master);
  source.start();
}

const SOUNDS = {
  metal(strength) {
    const base = 620 + Math.random() * 380;
    [1, 1.51, 2.37, 3.9].forEach((ratio, i) =>
      tone(base * ratio, { type: 'triangle', volume: (0.22 * strength) / (i + 1), duration: 0.28 - i * 0.05 }));
    noise({ volume: 0.35 * strength, duration: 0.05, frequency: 4200 });
  },
  wood(strength) {
    const base = 150 + Math.random() * 90;
    tone(base, { volume: 0.6 * strength, duration: 0.12, slideTo: base * 0.6 });
    noise({ volume: 0.5 * strength, duration: 0.06, frequency: 900 });
  },
  throw(strength) {
    noise({ volume: 0.25 + 0.35 * strength, duration: 0.28, frequency: 500, slideTo: 2200 });
  },
  point(combo) {
    tone(520 * 1.122 ** Math.min(combo * 2, 14), { type: 'square', volume: 0.07, duration: 0.16 });
  },
  win() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { type: 'square', volume: 0.1, duration: 0.24, delay: i * 0.12 }));
  },
  lose() {
    [392, 349, 294].forEach((f, i) => tone(f, { type: 'triangle', volume: 0.25, duration: 0.35, delay: i * 0.22 }));
  },
};

export function play(name, value = 1, minGap = 0.045) {
  if (!enabled || !context || context.state !== 'running') return;
  if (context.currentTime - (lastPlayed[name] ?? -1) < minGap) return;
  lastPlayed[name] = context.currentTime;
  SOUNDS[name](value);
}

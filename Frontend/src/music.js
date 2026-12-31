import { audio, loudness } from './sound';

// Two tunes written for this arcade: a lively one for the floor and a quiet one to think by.
// Each is played into memory once and then loops from there, which costs next to nothing.
const RATE = 32000;
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (name) => 12 * (Number(name.at(-1)) + 1) + NAMES[name[0]] + (name[1] === '#' ? 1 : 0);

// One line per bar: the bass note, the chord, and a melody of eight steps. "-" holds a note and "." is silence.
const FLOOR = {
  tempo: 116, lively: true,
  bars: [
    'A2 | A3 C4 E4 | A4 - C5 E5 - D5 C5 -', 'F2 | A3 C4 F4 | A4 - C5 F5 - E5 C5 -', 'C3 | G3 C4 E4 | G4 - C5 E5 - D5 E5 -', 'G2 | G3 B3 D4 | D5 - B4 G4 - A4 B4 -',
    'A2 | A3 C4 E4 | A4 - C5 E5 - D5 C5 -', 'F2 | A3 C4 F4 | A4 - C5 F5 - G5 A5 -', 'C3 | G3 C4 E4 | G5 - E5 C5 - D5 E5 -', 'G2 | G3 B3 D4 | D5 - - - . . G4 B4',
    'F2 | A3 C4 F4 | C5 - A4 C5 - F5 E5 -', 'G2 | G3 B3 D4 | D5 - B4 D5 - G5 D5 -', 'E2 | G3 B3 E4 | E5 - B4 E5 - G5 B4 -', 'A2 | A3 C4 E4 | A4 - - C5 - - E5 -',
    'F2 | A3 C4 F4 | F5 - E5 D5 - C5 A4 -', 'G2 | G3 B3 D4 | B4 - D5 G5 - F5 D5 -', 'A2 | A3 C4 E4 | E5 - - C5 - - A4 -', 'E2 | G#3 B3 E4 | G#4 - B4 E5 - - . .',
  ],
};
const TABLE = {
  tempo: 80, lively: false,
  bars: [
    'F2 | A3 C4 E4 | . . E5 - C5 - - -', 'E2 | G3 B3 D4 | . . D5 - B4 - - -', 'D2 | F3 A3 C4 | . . C5 - A4 - - -', 'C2 | E3 G3 B3 | G4 - - - . . . .',
    'F2 | A3 C4 E4 | . . A4 - C5 - E5 -', 'E2 | G3 B3 D4 | D5 - - - B4 - - -', 'A2 | G3 C4 E4 | C5 - - - A4 - - -', 'G2 | G3 B3 D4 | B4 - - - . . . .',
  ],
};

const render = ({ tempo, lively, bars }) => {
  const step = 30 / tempo; // An eighth note
  const context = new OfflineAudioContext(1, Math.round(bars.length * 8 * step * RATE), RATE);
  const soft = context.createBiquadFilter(); // Takes the edge off
  soft.frequency.value = lively ? 3600 : 1900;
  soft.connect(context.destination);

  const tone = (type, note, start, length, volume, slideTo) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(volume * 0.45, start + length * 0.6);
    gain.gain.linearRampToValueAtTime(0, start + length);
    oscillator.connect(gain).connect(soft);
    oscillator.start(start);
    oscillator.stop(start + length);
  };
  const hiss = context.createBuffer(1, RATE / 10, RATE);
  hiss.getChannelData(0).forEach((_, i, samples) => { samples[i] = Math.random() * 2 - 1; });
  const tick = (start, length, volume) => {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = hiss;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(gain).connect(soft);
    source.start(start, 0, length);
  };

  bars.forEach((bar, i) => {
    const from = i * 8 * step;
    const [bass, chord, melody] = bar.split('|').map((part) => part.trim().split(' '));
    const root = midi(bass[0]);
    const notes = chord.map(midi);
    for (let n = 0; n < 8; n++) {
      const at = from + n * step;
      if (lively) {
        tone('triangle', root + (n % 4 === 3 ? 12 : 0), at, step * 0.85, 0.3);
        for (const half of [0, 1]) tone('square', notes[(n * 2 + half) % 3] + 12, at + half * step / 2, step * 0.4, 0.028);
        tick(at, 0.04, n % 2 ? 0.07 : 0.035);
        if (n % 4 === 0) tone('sine', 48, at, 0.13, 0.4, 45);
        if (n % 4 === 2) tick(at, 0.1, 0.16);
      } else {
        tone('triangle', notes[[0, 1, 2, 1][n % 4]], at, step * 1.5, 0.1);
        if (n % 4 === 0) tone('triangle', root + (n ? 7 : 0), at, step * 3.6, 0.2);
      }
      if (melody[n] !== '-' && melody[n] !== '.') {
        let held = 1;
        while (melody[n + held] === '-') held++;
        tone(lively ? 'square' : 'sine', midi(melody[n]), at, step * held * 0.94, lively ? 0.085 : 0.13);
      }
    }
  });
  return context.startRendering();
};

const songs = { floor: { score: FLOOR }, table: { score: TABLE } };

const start = async (song) => {
  song.gain = audio().createGain();
  song.gain.gain.value = 0;
  song.gain.connect(audio().destination);
  const source = audio().createBufferSource();
  source.buffer = await render(song.score);
  source.loop = true;
  source.connect(song.gain);
  source.start();
};

// Fades over to a tune, or to silence with null. Call it only after the player has clicked something.
export const playMusic = (name, volume) => {
  if (!audio()) return;
  if (name && volume) {
    audio().resume();
    if (!songs[name].gain) start(songs[name]).catch(console.error);
  }
  for (const [key, { gain }] of Object.entries(songs)) {
    gain?.gain.setTargetAtTime(key === name ? 0.8 * loudness(volume) : 0, audio().currentTime, 0.35);
  }
};
export const pauseMusic = () => audio()?.suspend();

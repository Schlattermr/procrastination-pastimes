import { getSettings } from '../settings';

// Short square-wave blips, like an old sound chip
const TUNES = { // [frequency, start, length] in Hz and seconds
  press: [[440, 0, 0.04]],
  last: [[660, 0, 0.08], [990, 0.1, 0.16]],
  bad: [[160, 0, 0.09], [120, 0.09, 0.14]],
  win: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]],
  lose: [[392, 0, 0.14], [330, 0.14, 0.14], [262, 0.28, 0.3]],
};
let context;

// Shared with the music. Browsers only let it start once the player has clicked or typed something.
export const audio = () => {
  if (!window.AudioContext) return null;
  return context ??= new AudioContext();
};

// Ears hear volume in steps that grow, so half on the slider should sound like half
export const loudness = (volume) => (volume / 100) ** 2;

export function play(name) {
  const { muted, sound } = getSettings();
  if (muted || !sound || !audio()) return;
  context.resume();
  for (const [frequency, start, length] of TUNES[name]) {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const from = context.currentTime + start;
    oscillator.type = 'square';
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0.14 * loudness(sound), from);
    volume.gain.exponentialRampToValueAtTime(0.0001, from + length);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(from);
    oscillator.stop(from + length);
  }
}

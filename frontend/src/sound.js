// Short square-wave blips, like an old sound chip. Off until the player turns them on.
const STORAGE_KEY = 'sound';
const TUNES = { // [frequency, start, length] in Hz and seconds
  press: [[440, 0, 0.04]],
  bad: [[160, 0, 0.09], [120, 0.09, 0.14]],
  win: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]],
  lose: [[392, 0, 0.14], [330, 0.14, 0.14], [262, 0.28, 0.3]],
};
let context;

export const isSoundOn = () => localStorage.getItem(STORAGE_KEY) === 'on';
export const setSoundOn = (on) => localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');

export function play(name) {
  if (!isSoundOn() || !window.AudioContext) return;
  context ??= new AudioContext();
  context.resume();
  for (const [frequency, start, length] of TUNES[name]) {
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const from = context.currentTime + start;
    oscillator.type = 'square';
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0.05, from);
    volume.gain.exponentialRampToValueAtTime(0.0001, from + length);
    oscillator.connect(volume).connect(context.destination);
    oscillator.start(from);
    oscillator.stop(from + length);
  }
}

import { useSyncExternalStore } from 'react';

// What the player chose on the settings screen, kept in this browser
const STORAGE_KEY = 'settings';
export const DEFAULTS = {
  muted: false, music: 50, sound: 60, gameMusic: true, // Volumes from 0 to 100
  room: 'auto', // auto, sharp, light or off
  text: 'normal', // normal, large or largest
  motion: true, lines: false, fourColors: false,
};
const less = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const listeners = new Set();

const load = () => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return DEFAULTS;
  }
};
let settings = load();

// True if things should fade instead of fly, because of these settings or the device's
export const isCalm = () => !settings.motion || Boolean(less?.matches);

// app.css reacts to these classes
const apply = () => {
  const { classList, dataset } = document.documentElement;
  classList.toggle('calm', isCalm());
  classList.toggle('lines', settings.lines);
  classList.toggle('four-colors', settings.fourColors);
  dataset.text = settings.text;
};
const changed = () => {
  apply();
  listeners.forEach((listener) => listener());
};
less?.addEventListener?.('change', changed);
apply();

export const getSettings = () => settings;
export const changeSettings = (changes) => {
  settings = { ...settings, ...changes };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  changed();
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useSettings = () => useSyncExternalStore(subscribe, getSettings);

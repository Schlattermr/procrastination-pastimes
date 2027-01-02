import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// The phone's camera, microphone and motion sensors, for the party games. Browsers only allow them on HTTPS or localhost, and only
// after the player pressed something. What they measure stays on this device, unless a game sends a number or a photo.
// Each sensor has a state: off, asking, on, denied (the player said no), or missing (no such sensor, or no HTTPS).

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const stop = (stream) => stream?.getTracks().forEach((track) => track.stop());
const reasonOf = ({ name }) => (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'missing');

export const vibrate = (pattern) => navigator.vibrate?.(pattern); // iPhones don't have it

function useStream(constraints) {
  const [state, setState] = useState('off');
  const [stream, setStream] = useState(null);
  const gone = useRef(false);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('missing');
      return false;
    }
    setState('asking');
    try {
      const opened = await navigator.mediaDevices.getUserMedia(constraints);
      if (gone.current) {
        stop(opened);
        return false;
      }
      opened.getTracks().forEach((track) => track.addEventListener('ended', () => setState('off'))); // Such as when the phone was locked
      setStream(opened);
      setState('on');
      return true;
    } catch (error) {
      setState(reasonOf(error));
      return false;
    }
  }, [constraints]);

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; };
  }, []);
  useEffect(() => () => stop(stream), [stream]);
  return { state, stream, start };
}

const CAMERA = { video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false };
const PHOTO_SIZE = 900;

const draw = (source, width, height, size) => {
  const scale = Math.min(1, size / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
};

// The average color of the middle part of a picture
const average = (canvas, part) => {
  const width = Math.max(1, Math.round(canvas.width * part));
  const height = Math.max(1, Math.round(canvas.height * part));
  const { data } = canvas.getContext('2d').getImageData((canvas.width - width) >> 1, (canvas.height - height) >> 1, width, height);
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) sum[j] += data[i + j];
  const [red, green, blue] = sum.map((total) => Math.round(total / (data.length / 4)));
  return { red, green, blue };
};
const AIM = 0.12; // How much of the picture the ring in the viewfinder covers

// Drawing a photo anew also drops what the camera wrote in it, such as the place
const toPhoto = (canvas) => canvas.toDataURL('image/jpeg', 0.7);

/** Turns a file from the phone's own camera app into what the live camera gives, for when that isn't allowed */
export const readPhoto = async (file) => {
  const picture = await createImageBitmap(file);
  const canvas = draw(picture, picture.width, picture.height, PHOTO_SIZE);
  return { photo: toPhoto(canvas), color: average(canvas, AIM) };
};

export function useCamera() {
  const { state, stream, start } = useStream(CAMERA);
  const video = useRef(null);
  const attach = useCallback((element) => {
    video.current = element;
    if (element) element.srcObject = stream;
  }, [stream]);
  const look = useCallback((size) => {
    const { videoWidth, videoHeight } = video.current ?? {};
    return videoWidth ? draw(video.current, videoWidth, videoHeight, size) : null;
  }, []);

  return useMemo(() => ({
    state, start, attach,
    takePhoto: () => { const canvas = look(PHOTO_SIZE); return canvas && toPhoto(canvas); },
    readColor: () => { const canvas = look(160); return canvas && average(canvas, AIM); },
    /** From 0 to 1, or null without a picture */
    brightness: () => {
      const canvas = look(40);
      if (!canvas) return null;
      const { red, green, blue } = average(canvas, 1);
      return (red + green + blue) / 765;
    },
  }), [state, start, attach, look]);
}

// Without the corrections for phone calls, which make loud and quiet voices the same
const MICROPHONE = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
const SILENCE = -100;

export function useMicrophone() {
  const { state, stream, start } = useStream(MICROPHONE);
  const level = useRef(SILENCE); // In decibels below the loudest the microphone can hear, smoothed over about 0.2 seconds

  useEffect(() => {
    if (!stream || !window.AudioContext) return undefined;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let power = 0;
    const timer = setInterval(() => {
      if (context.state === 'suspended') context.resume();
      analyser.getFloatTimeDomainData(samples);
      power = power * 0.75 + (samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length) * 0.25;
      level.current = Math.max(SILENCE, 10 * Math.log10(power + 1e-10));
    }, 50);
    return () => {
      clearInterval(timer);
      context.close();
      level.current = SILENCE;
    };
  }, [stream]);

  return useMemo(() => ({
    state, start,
    level: () => level.current,
    /** Listens for a while, and returns how loud the quiet and the loud moments were */
    listen: async (ms) => {
      const heard = [];
      await wait(250); // The sound of pressing the button
      for (let time = 0; time < ms; time += 50) {
        await wait(50);
        heard.push(level.current);
      }
      heard.sort((a, b) => a - b);
      return { quiet: heard[Math.floor(heard.length * 0.5)], loud: heard[Math.floor(heard.length * 0.95)] };
    },
  }), [state, start]);
}

// The difference between two directions, from -180 to 180 degrees
export const angleBetween = (from, to) => ((to - from + 540) % 360 + 360) % 360 - 180;

export function useMotion() {
  const [state, setState] = useState('off');
  const now = useRef({ heading: null, turned: 0, spun: 0, beta: 0, gamma: 0, force: 0 });
  const cleanup = useRef(null);

  const start = useCallback(async () => {
    if (cleanup.current) return true;
    if (!window.isSecureContext || !window.DeviceOrientationEvent || !window.DeviceMotionEvent) {
      setState('missing');
      return false;
    }
    setState('asking');
    try {
      // Only iPhones ask, and both questions have to be asked while the button is being pressed
      const ask = (event) => event.requestPermission?.() ?? 'granted';
      const answers = await Promise.all([ask(DeviceOrientationEvent), ask(DeviceMotionEvent)]);
      if (answers.some((answer) => answer !== 'granted')) {
        setState('denied');
        return false;
      }
    } catch {
      setState('denied');
      return false;
    }

    let works = false;
    const turn = ({ alpha, beta, gamma }) => {
      if (alpha === null) return; // Computers have the event, but no sensor
      works = true;
      const heading = (360 - alpha) % 360; // Alpha grows to the left
      const last = now.current;
      const change = last.heading === null ? 0 : angleBetween(last.heading, heading);
      now.current = { ...last, heading, turned: last.turned + change, spun: last.spun + Math.abs(change), beta, gamma };
    };
    const move = ({ acceleration: pull }) => {
      if (!pull || pull.x === null) return;
      const force = Math.hypot(pull.x, pull.y, pull.z);
      now.current = { ...now.current, force: now.current.force * 0.85 + force * 0.15 };
    };
    window.addEventListener('deviceorientation', turn);
    window.addEventListener('devicemotion', move);
    cleanup.current = () => {
      window.removeEventListener('deviceorientation', turn);
      window.removeEventListener('devicemotion', move);
      cleanup.current = null;
    };
    for (let i = 0; i < 20 && !works; i++) await wait(100);
    if (!works) cleanup.current?.();
    setState(works ? 'on' : 'missing');
    return works;
  }, []);

  useEffect(() => () => cleanup.current?.(), []);
  /* now() gives: turned, how far to the right (in degrees, and over 360 after a full turn); spun, the same but in any direction;
     beta and gamma, the tilt; and force, how much the phone is moved, in m/s² */
  return useMemo(() => ({ state, start, now: () => now.current }), [state, start]);
}

/** Keeps the screen on, where the browser can */
export function useAwake(isAwake) {
  useEffect(() => {
    if (!isAwake || !navigator.wakeLock) return undefined;
    let lock;
    let gone = false;
    const ask = async () => {
      if (document.hidden) return;
      try {
        const granted = await navigator.wakeLock.request('screen');
        if (gone) granted.release();
        else lock = granted;
      } catch {
        // Such as when the battery is low
      }
    };
    ask();
    document.addEventListener('visibilitychange', ask); // It's lost when the page is hidden
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', ask);
      lock?.release();
    };
  }, [isAwake]);
}

import { useEffect, useRef, useState } from 'react';
import { cry, play } from '../../audio/sound';
import PixelArt from '../../components/PixelArt';
import { useAwake, useCamera, useMicrophone, useMotion, vibrate } from '../../hooks/sensors';
import { useGame } from '../../hooks/useGame';
import { getSettings } from '../../settings';
import Cabinet from '../shared/Cabinet';
import { OnPhone } from '../shared/Invite';
import Sensor from './Sensor';

const NAMES_KEY = 'baby-names'; // So nobody has to type them again
const LOOK_MS = 1000;
const STEP = 0.1; // Seconds between two looks at the sensors
const MOTION = ['Rock', 'Still', 'FaceDown'];
const SOUND = ['Shush', 'Sing'];
const PACES = { Calm: 'Calm, every 3 to 10 minutes', Normal: 'Normal, every 1 to 5 minutes', Wild: 'Wild, every minute' };

// What the baby wants, how long it takes, and whether it's getting that right now
const NEEDS = {
  Rock: { text: 'Rock me gently!', seconds: 8, feels: ({ motion }) => motion.now().force > 0.7 && motion.now().force < 9, spoils: ({ motion }) => motion.now().force > 14 },
  Still: { text: 'Hold me upright, and don’t move at all.', seconds: 6, feels: ({ motion }) => motion.now().force < 0.4 && Math.abs(motion.now().beta) > 35 && Math.abs(motion.now().beta) < 125, spoils: ({ motion }) => motion.now().force > 2 },
  FaceDown: { text: 'It’s too bright! Lay me on my face.', seconds: 6, feels: ({ motion }) => Math.abs(motion.now().beta) > 150 },
  Shush: { text: 'Say shhhhh to me.', seconds: 4, feels: ({ loudness }) => loudness > 8 && loudness < 38 },
  Sing: { text: 'Sing me a lullaby!', seconds: 7, feels: ({ loudness }) => loudness > 12 },
  Dark: { text: 'Cover my camera. I want it dark.', seconds: 6, feels: ({ camera }) => (camera.brightness() ?? 1) < 0.14 },
  Pat: { text: 'Pat my back!', pats: 20 },
  Tickle: { text: 'Tickle my tummy!', pixels: 7000 },
};

const say = (text) => {
  if (getSettings().muted || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(text));
};

const Setup = ({ act, sensors, error, last }) => {
  const [names, setNames] = useState(() => localStorage.getItem(NAMES_KEY) ?? '');
  const [pace, setPace] = useState('Normal');
  const list = names.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);

  const start = (e) => {
    e.preventDefault();
    localStorage.setItem(NAMES_KEY, names);
    const needs = [...(sensors.motion.state === 'on' ? MOTION : []), ...(sensors.mic.state === 'on' ? SOUND : []), ...(sensors.camera.state === 'on' ? ['Dark'] : [])];
    act('start', { names: list, needs, pace });
  };
  return (
    <>
      {last}
      <OnPhone path="/thebaby" />
      <form className="menu" onSubmit={start}>
        <p>Use a phone that nobody needs tonight. It sleeps in the room while you do something else, and wakes up when you least expect it.</p>
        <label>Who is here? Separate the names with commas.<input value={names} onChange={(e) => setNames(e.target.value)} placeholder="Ana, Ben, Cas" autoComplete="off" spellCheck={false} required /></label>
        <label>How often it wakes up<select value={pace} onChange={(e) => setPace(e.target.value)}>{Object.entries(PACES).map(([name, text]) => <option key={name} value={name}>{text}</option>)}</select></label>
        <p>The more it can feel, the more it wants:</p>
        <div className="baby-sensors">
          <Sensor name="motion" sensor={sensors.motion} />
          <Sensor name="microphone" sensor={sensors.mic} />
          <Sensor name="camera" sensor={sensors.camera} />
        </div>
        <p role="alert" className="error">{error}</p>
        <button className="button" disabled={list.length < 2}>Put the baby to bed</button>
      </form>
    </>
  );
};

// Gets a new key for everything the baby wants
const Want = ({ game, act, sensors }) => {
  const { need, number } = game;
  const { text, seconds, feels, spoils, pats, pixels } = NEEDS[need];
  const [progress, setProgress] = useState(0);
  const last = useRef({ sent: 0, pat: 0, heard: [] });
  const latest = useRef(sensors);
  useEffect(() => { latest.current = sensors; });

  useEffect(() => {
    if (!feels) return undefined;
    const timer = setInterval(() => {
      const { mic } = latest.current;
      const level = mic.level();
      last.current.heard = [...last.current.heard.slice(-80), level];
      const silence = Math.min(...last.current.heard);
      const now = { ...latest.current, loudness: level - silence };
      if (spoils?.(now)) setProgress(0);
      else if (feels(now)) setProgress((old) => old + STEP / seconds);
    }, STEP * 1000);
    return () => clearInterval(timer);
  }, [feels, spoils, seconds]);

  // Until the server knows, since a request can get lost
  const isDone = progress >= 0.999;
  useEffect(() => {
    if (!isDone) return undefined;
    vibrate(150);
    const soothe = () => act('soothe', { number });
    soothe();
    const timer = setInterval(soothe, 400);
    return () => clearInterval(timer);
  }, [isDone, act, number]);

  const pat = () => {
    if (!pats || Date.now() - last.current.pat < 120) return;
    last.current.pat = Date.now();
    setProgress((old) => old + 1 / pats);
  };
  const tickle = (e) => {
    if (pixels) setProgress((old) => old + Math.hypot(e.movementX, e.movementY) / pixels);
  };
  return (
    <div className="want">
      <p className="line">“{text}”</p>
      <div className="power" role="progressbar" aria-label="How calm the baby is" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(progress * 100))}><i style={{ width: `${Math.min(100, progress * 100)}%` }} /></div>
      <button type="button" className="baby awake" aria-label={pats ? 'Pat the baby' : 'The baby'} onClick={pat} onPointerMove={tickle}><PixelArt name="crybaby" /></button>
    </div>
  );
};

const Night = ({ game, act, sensors, isCrying }) => {
  const { players, called, secondsLeft, lastEvent, need, number, needsLeft } = game;
  const isListening = SOUND.includes(need);
  const left = useRef(secondsLeft);
  useEffect(() => { left.current = secondsLeft; });

  const name = isCrying ? players[called].name : null;
  useEffect(() => {
    if (!name) return undefined;
    vibrate([500, 200, 500]);
    say(`${name}! ${name}! Waaah!`);
    return undefined;
  }, [name]);

  // It cries louder and louder, but not while it listens
  useEffect(() => {
    if (!isCrying) return undefined;
    const wail = () => cry(1 - (left.current ?? 60) / 60);
    wail();
    if (isListening) return undefined;
    const timer = setInterval(wail, 2600);
    return () => clearInterval(timer);
  }, [isCrying, isListening, number]);

  const lastName = lastEvent && players[lastEvent.player].name;
  const soothed = lastEvent?.soothed;
  useEffect(() => {
    if (lastName && !isCrying) play(soothed ? 'last' : 'lose');
  }, [lastName, soothed, isCrying]);

  if (isCrying) {
    return (
      <>
        <p className="status hunt-task" role="alert">{name}, the baby wants you! <span className={secondsLeft <= 15 ? 'hurry' : ''}>{secondsLeft} s</span></p>
        <Want key={number} game={game} act={act} sensors={sensors} />
        <p className="muted">{needsLeft === 1 ? 'This is the last thing it wants.' : `It wants ${needsLeft} things.`}</p>
      </>
    );
  }
  return (
    <>
      <p className="status hunt-task" role="status">
        {lastEvent ? soothed ? `Good job, ${lastName}! It's asleep again.` : `Meltdown! ${lastName} was too late.` : 'Shh, it’s asleep. Put it somewhere in the room and play something else.'}
      </p>
      <div className="baby"><PixelArt name="baby" /><p className="zzz" aria-hidden="true">Zzz…</p></div>
      <p className="muted">Keep this page open and the sound on. On an iPhone, turn off silent mode.</p>
    </>
  );
};

const Cradle = ({ players }) => (
  <ul className="hud tally" aria-label="Meltdowns">{players.map(({ name, meltdowns, soothed }) => <li key={name}>{name}: {meltdowns} {meltdowns === 1 ? 'meltdown' : 'meltdowns'}, {soothed} soothed</li>)}</ul>
);

const BabyGame = () => {
  const { game, error, act, refresh } = useGame('baby');
  const motion = useMotion();
  const mic = useMicrophone();
  const camera = useCamera();
  const sensors = { motion, mic, camera };
  const [present, setPresent] = useState(false); // After a reload somebody has to press something, or there is no sound and no sensor
  const stage = game?.stage;
  const isNight = stage === 'Asleep' || stage === 'Crying';
  useAwake(isNight);

  useEffect(() => {
    if (!isNight || !present) return undefined;
    const timer = setInterval(refresh, LOOK_MS);
    return () => clearInterval(timer);
  }, [isNight, present, refresh]);

  const frame = (children, controls) => <Cabinet game="thebaby" title="The Baby" controls={controls}>{children}</Cabinet>;
  if (!game) return frame(<p className="status" role="status">{error || 'Warming the milk…'}</p>);

  if (!isNight) {
    const fewest = Math.min(...game.players.map(({ meltdowns }) => meltdowns));
    const best = game.players.filter(({ meltdowns }) => meltdowns === fewest).map(({ name }) => name);
    return frame(
      <Setup
        act={(...move) => { setPresent(true); return act(...move); }} sensors={sensors} error={error}
        last={stage === 'Over' && <div className="panel result" role="alert"><h2>Good night! Best with babies: {new Intl.ListFormat('en').format(best)}</h2><Cradle players={game.players} /></div>}
      />
    );
  }
  if (!present) {
    const wake = async () => {
      setPresent(true);
      play('press');
      await motion.start(); // First, as iPhones only ask while the button is being pressed
      await mic.start();
      await camera.start();
    };
    return frame(<div className="sensor"><p>The baby is still here. Its phone just has to be turned on again.</p><button type="button" className="button gold" onClick={wake}>Continue the night</button></div>);
  }
  return frame(
    <>
      <video ref={camera.attach} className="hidden-eye" autoPlay playsInline muted aria-hidden="true" tabIndex={-1} />
      <p role="alert" className="error">{error}</p>
      <Night game={game} act={act} sensors={sensors} isCrying={stage === 'Crying'} />
      <Cradle players={game.players} />
    </>,
    <div className="buttons"><button className="button quiet" onClick={() => act('finish')}>End the night</button></div>
  );
};

export default BabyGame;

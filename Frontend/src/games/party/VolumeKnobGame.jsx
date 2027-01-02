import { useEffect, useRef, useState } from 'react';
import { play } from '../../audio/sound';
import { useAwake, useMicrophone, vibrate } from '../../hooks/sensors';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';
import Sensor from './Sensor';

const NAME = 'volumeknob';
const TITLE = 'Volume Knob';
const RANGE_KEY = 'voice-range'; // How loud silence and this player's loudest shout are on this phone
const SPEAK_MS = 4000;
const ALARM_MS = 2500; // So the phone doesn't wake up from its own alarm

// How loud each target is, for people without a decibel meter in their head
const LIKE = { 10: 'a breath', 20: 'a whisper in a library', 30: 'a secret', 40: 'a bedtime story', 50: 'a chat on the couch', 60: 'a teacher', 70: 'a market seller', 80: 'an angry neighbor', 90: 'a stadium', 100: 'everything you have' };
const SLEEPERS = [['Light', 7], ['Normal', 12], ['Deep', 18]]; // Decibels above the silence that wake the phone

const readRange = () => {
  try {
    return JSON.parse(sessionStorage.getItem(RANGE_KEY));
  } catch {
    return null;
  }
};

const Knob = ({ shot, name }) => (
  <div className="knob">
    <svg viewBox="0 0 200 118" role="img" aria-label={`${name}: ${shot.level}, and the target was ${shot.target}`}>
      <path d="M20 104a80 80 0 0 1 160 0" fill="none" stroke="rgb(255 255 255 / 22%)" strokeWidth="14" />
      <g transform={`rotate(${shot.target * 1.8 - 90} 100 104)`}><path d="M100 10v28" stroke="#ffc845" strokeWidth="8" /></g>
      <g className="needle" style={{ '--to': `${shot.level * 1.8 - 90}deg` }}><path d="M100 104V30" stroke="#fff6dc" strokeWidth="5" strokeLinecap="round" /></g>
      <circle cx="100" cy="104" r="9" fill="#fff6dc" />
    </svg>
    <p><strong>{name}: {shot.level}</strong>, and the target was {shot.target}. {shot.points ? `+${shot.points}` : 'No points!'}</p>
  </div>
);

// Everybody's voice and phone are different, so first the phone learns what silence and a shout are
const Tuning = ({ mic, onDone }) => {
  const [step, setStep] = useState(null);
  const [failed, setFailed] = useState(false);
  const tune = async () => {
    setFailed(false);
    setStep('Shh! Listening to the silence…');
    const { quiet } = await mic.listen(1500);
    setStep('Now shout PIZZA as loud as you ever want to!');
    const { loud } = await mic.listen(3000);
    setStep(null);
    if (loud - quiet < 12) setFailed(true);
    else onDone({ quiet, loud });
  };
  return (
    <div className="sensor">
      {step ? <p className="listening" role="status">{step}</p> : (
        <>
          <p>{failed ? "That was hardly louder than the silence. Hold your phone like a microphone, and try again." : 'First your phone has to get to know your voice. Be quiet, and then shout when it says so.'}</p>
          <button type="button" className="button gold" onClick={tune}>Tune my phone</button>
        </>
      )}
    </div>
  );
};

const Speak = ({ game, act, mic }) => {
  const [range, setRange] = useState(readRange);
  const [listening, setListening] = useState(false);
  if (mic.state !== 'on') return <Sensor name="microphone" sensor={mic} />;
  if (!range) return <Tuning mic={mic} onDone={(tuned) => { sessionStorage.setItem(RANGE_KEY, JSON.stringify(tuned)); setRange(tuned); }} />;

  const speak = async () => {
    setListening(true);
    const { loud } = await mic.listen(SPEAK_MS);
    const level = Math.round(((loud - range.quiet) / (range.loud - range.quiet)) * 100);
    await act('speak', { level: Math.min(100, Math.max(0, level)) });
    setListening(false);
  };
  return (
    <div className="sensor">
      <p className="line">“{game.idea}”</p>
      {listening ? <p className="listening" role="status">Say it now!</p> : (
        <>
          <button type="button" className="button gold" onClick={speak}>I&apos;m ready</button>
          <button type="button" className="button quiet" onClick={() => setRange(null)}>Tune my phone again</button>
        </>
      )}
    </div>
  );
};

// This phone lies on the table and listens. Without a microphone, its owner does.
const Sleeper = ({ game, act, mic }) => {
  const { sneaking, turnNumber } = game;
  const [depth, setDepth] = useState(1);
  const [noise, setNoise] = useState(0);
  const calm = useRef([]); // What the room sounded like lately, between the thieves
  const deafUntil = useRef(0);
  const limit = SLEEPERS[depth][1];
  const isOn = mic.state === 'on';

  useEffect(() => {
    if (!isOn) return undefined;
    let woken = false;
    const timer = setInterval(() => {
      const level = mic.level();
      const isDeaf = Date.now() < deafUntil.current;
      if (!sneaking && !isDeaf) calm.current = [...calm.current.slice(-99), level];
      const silence = [...calm.current].sort((a, b) => a - b)[Math.floor(calm.current.length * 0.3)] ?? level;
      setNoise(Math.round(Math.min(1, Math.max(0, (level - silence) / limit)) * 20) * 5); // In steps, to draw less often
      if (!sneaking || woken || isDeaf || level - silence < limit) return;
      woken = true;
      deafUntil.current = Date.now() + ALARM_MS;
      play('alarm');
      vibrate([300, 100, 300, 100, 300]);
      act('wake', { turn: turnNumber });
    }, 100);
    return () => clearInterval(timer);
  }, [isOn, mic, sneaking, limit, turnNumber, act]);

  return (
    <div className="sensor sleeper">
      <p className="zzz" aria-hidden="true">{noise > 60 ? 'z?' : 'Zzz…'}</p>
      <p>Put this phone in the middle of the table. {isOn ? 'It hears everything.' : 'You have to listen for it.'}</p>
      {isOn ? (
        <>
          <div className="power noise" aria-hidden="true"><i style={{ width: `${noise}%` }} /></div>
          <div className="buttons" role="group" aria-label="How deep it sleeps">
            {SLEEPERS.map(([name], i) => <button key={name} type="button" className="button quiet" aria-pressed={depth === i} onClick={() => setDepth(i)}>{name} sleeper</button>)}
          </div>
        </>
      ) : (
        <>
          <Sensor name="microphone" sensor={mic} />
          <button type="button" className="button" disabled={!sneaking} onClick={() => act('wake', { turn: turnNumber })}>I heard that!</button>
        </>
      )}
    </div>
  );
};

const statusOf = ({ game, you }, nameOf) => {
  const { playing, snack, turn, sneaking, target, guard, number } = game;
  if (!playing) {
    return snack ? `${guard === you ? 'Your' : `${nameOf(guard)}'s`} phone goes to sleep on the table. Everybody else does noisy things next to it, without waking it.`
      : number === 1 ? 'Say a sentence exactly as loud as you are told. Nobody sees how loud it is until it is too late.' : 'Back to the knob! Say it exactly as loud as you are told.';
  }
  if (!snack) return turn === you ? `Say this at ${target} out of 100, like ${LIKE[target]}.` : `${nameOf(turn)} aims for ${target} out of 100, like ${LIKE[target]}. Be quiet!`;
  if (turn === you) return sneaking ? `Now: ${game.idea}. Then press the button.` : `Your turn to sneak! You have to: ${game.idea}.`;
  return sneaking ? `Shh! ${nameOf(turn)} is sneaking: ${game.idea}.` : `${nameOf(turn)} has to: ${game.idea}.`;
};

const VolumeTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const { number, count, playing, snack, guard, turn, turnNumber, sneaking, secondsLeft, caught, lastShot, lastTheft, scores } = game;
  const mic = useMicrophone();
  useAwake(!over);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);

  const hasEnded = lastShot !== null;
  useEffect(() => {
    if (hasEnded) play('press');
  }, [hasEnded, turnNumber]);
  const isYours = turn === you;
  useEffect(() => {
    if (isYours) vibrate(150);
  }, [isYours]);

  const controls = over ? null
    : !playing ? <div className="buttons"><button className="button gold" onClick={() => act('begin', { afterRound: number })}>Start round {number}</button></div>
      : snack && isYours ? <div className="buttons">{sneaking ? <button className="button gold" onClick={() => act('escape')}>Done, and it sleeps!</button> : <button className="button gold" onClick={() => act('sneak')}>Start sneaking</button>}</div> : null;

  return (
    <Cabinet game={NAME} title={TITLE} options={<button className="button quiet" onClick={leave}>Leave</button>} controls={controls} outcome={winners.includes(you) ? 'win' : over ? 'lose' : null}>
      <p className="hud">
        <span>Round {number} of {count}</span>
        {secondsLeft !== null && <span className={secondsLeft <= 5 ? 'hurry' : ''} role="timer">{secondsLeft} s</span>}
      </p>
      <p role="alert" className="error">{error}</p>
      {over ? <RoomResult room={room} title={`${new Intl.ListFormat('en').format(winners.map(nameOf))} won!`} act={act} /> : (
        <>
          <p className="court-kind"><strong>{snack ? 'Snack burglar' : 'Volume knob'}</strong></p>
          <p className="status hunt-task" role="status">{statusOf(room, nameOf)}</p>
          {playing && !snack && isYours && <Speak key={turnNumber} game={game} act={act} mic={mic} />}
          {snack && guard === you && <Sleeper game={game} act={act} mic={mic} />}
        </>
      )}
      {lastShot && <Knob key={turnNumber} shot={lastShot} name={nameOf(lastShot.seat)} />}
      {lastTheft && <p className="court-kind">{nameOf(lastTheft.seat)} {lastTheft.caught ? 'woke it up!' : 'got away with it. +1'}</p>}
      <ul className="hud tally" aria-label="Points">
        {players.map(({ name }, seat) => <li key={name} className={turn === seat || winners.includes(seat) ? 'turn' : ''}>{nameOf(seat)}: {scores[seat]}{caught[seat] && ' (caught)'}</li>)}
      </ul>
    </Cabinet>
  );
};

const VolumeKnobGame = () => <RoomGame name={NAME} title={TITLE} Table={VolumeTable} />;
export default VolumeKnobGame;

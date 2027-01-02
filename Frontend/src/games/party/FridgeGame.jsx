import { useEffect, useRef, useState } from 'react';
import { play } from '../../audio/sound';
import { angleBetween, useAwake, useMotion, vibrate } from '../../hooks/sensors';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';
import Sensor from './Sensor';

const NAME = 'fridge';
const TITLE = "Where's the Fridge?";
const ENOUGH = 0.85; // Of the spins, since nobody counts exactly with their eyes closed

const describe = (degrees) => (Math.abs(degrees) < 3 ? 'spot on' : `${Math.abs(degrees)}° too far ${degrees > 0 ? 'right' : 'left'}`);

// Where everybody pointed last, with what they were looking for at the top
const Compass = ({ aims, nameOf }) => (
  <div className="compass">
    <svg viewBox="0 0 220 220" role="img" aria-label={aims.map(({ seat, degrees }) => `${nameOf(seat)}: ${describe(degrees)}`).join(', ')}>
      <circle cx="110" cy="110" r="84" fill="none" stroke="rgb(255 255 255 / 25%)" strokeWidth="3" />
      <path d="M110 12l9 16h-18z" fill="#ffc845" />
      {aims.map(({ seat, degrees }, i) => {
        const angle = (degrees * Math.PI) / 180;
        return (
          <g key={seat} opacity={i === aims.length - 1 ? 1 : 0.6}>
            <path d={`M110 110L${110 + 78 * Math.sin(angle)} ${110 - 78 * Math.cos(angle)}`} stroke={i === aims.length - 1 ? '#ffc845' : '#fff6dc'} strokeWidth="5" strokeLinecap="round" />
            <text x={110 + 97 * Math.sin(angle)} y={110 - 97 * Math.cos(angle)} fill="#fff6dc" fontSize="13" fontWeight="700" textAnchor="middle" dominantBaseline="middle">{nameOf(seat).slice(0, 3)}</text>
          </g>
        );
      })}
    </svg>
    <ul>{aims.toReversed().map(({ seat, target, degrees, points }) => <li key={seat}><strong>{nameOf(seat)}</strong> and {target}: {describe(degrees)}, +{points}</li>)}</ul>
  </div>
);

// Gets a new key for every turn
const Spin = ({ game, act, motion }) => {
  const { target, spins, twist, turnNumber } = game;
  const [step, setStep] = useState('aim');
  const from = useRef(null);

  useEffect(() => {
    if (step !== 'spin') return undefined;
    const timer = setInterval(() => {
      if (motion.now().spun - from.current.spun < 360 * spins * ENOUGH) return;
      play('last');
      vibrate([200, 100, 200]);
      setStep('point');
    }, 100);
    return () => clearInterval(timer);
  }, [step, motion, spins]);

  if (motion.state !== 'on') return <Sensor name="motion" sensor={motion} />;
  if (step === 'aim') {
    return (
      <div className="sensor">
        <p>Hold your phone flat, like a remote control. Point its top at <strong>{target}</strong>, and remember where that is.</p>
        <button type="button" className="button gold" onClick={() => { from.current = motion.now(); play('press'); setStep('spin'); }}>It&apos;s right there</button>
        <button type="button" className="button quiet" onClick={() => act('other')}>We don&apos;t have that</button>
      </div>
    );
  }
  const point = () => act('point', { turn: turnNumber, degrees: Math.round(angleBetween(from.current.turned, motion.now().turned)) });
  return (
    <div className="sensor">
      <p>{step === 'spin' ? <>Close your eyes, and spin around {spins === 1 ? 'once' : `${spins} times`}, until you hear a sound. {twist}</> : <>Keep your eyes closed! Point at <strong>{target}</strong>, and tap the big button.</>}</p>
      <button type="button" className="button gold giant" disabled={step === 'spin'} onClick={point}>{step === 'spin' ? 'Keep spinning…' : 'There!'}</button>
    </div>
  );
};

const FridgeTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const { turn, turnNumber, number, count, target, spins, twist, secondsLeft, aims, scores } = game;
  const motion = useMotion();
  useAwake(!over);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);
  const isYours = turn === you;

  useEffect(() => {
    if (!isYours) return;
    play('press');
    vibrate(150);
  }, [isYours]);

  return (
    <Cabinet game={NAME} title={TITLE} options={<button className="button quiet" onClick={leave}>Leave</button>} outcome={winners.includes(you) ? 'win' : over ? 'lose' : null}>
      <p className="hud">
        <span>Round {number} of {count}</span>
        {secondsLeft !== null && <span className={secondsLeft <= 10 ? 'hurry' : ''} role="timer">{secondsLeft} s</span>}
      </p>
      <p role="alert" className="error">{error}</p>
      {over ? <RoomResult room={room} title={`${new Intl.ListFormat('en').format(winners.map(nameOf))} won!`} act={act} /> : (
        <>
          <p className="status hunt-task" role="status">{isYours ? `Your turn! Where's ${target}?` : `${nameOf(turn)} has to find ${target}, after ${spins === 1 ? 'one spin' : `${spins} spins`} with closed eyes.`}</p>
          {isYours ? <Spin key={turnNumber} game={game} act={act} motion={motion} /> : (
            <>
              {twist && <p className="court-twist"><strong>Twist:</strong> {twist}</p>}
              <p className="muted">Make room, and keep them away from stairs and sharp corners.</p>
            </>
          )}
        </>
      )}
      {aims.length > 0 && <Compass aims={aims} nameOf={nameOf} />}
      <ul className="hud tally" aria-label="Points">
        {players.map(({ name }, seat) => <li key={name} className={turn === seat || winners.includes(seat) ? 'turn' : ''}>{nameOf(seat)}: {scores[seat]}</li>)}
      </ul>
    </Cabinet>
  );
};

const FridgeGame = () => <RoomGame name={NAME} title={TITLE} Table={FridgeTable} />;
export default FridgeGame;

import { useEffect } from 'react';
import { play } from '../../audio/sound';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';

const NAME = 'controlroom';
const TITLE = 'Control Room';

// What is special about a shift
const EVENTS = {
  NightShift: ['Night shift', '4 seconds less for every repair, but each gives 5% power.'],
  Inspector: ['The inspector is here', 'Mistakes cost 10% power, but every repair gives 4%.'],
  MovingDay: ['Moving day', 'Halfway through, all machines go to somebody else.'],
  GustOfWind: ['A gust of wind', 'Halfway through, all pages of the manual go to somebody else.'],
  BadReception: ['Bad reception', 'Letters are missing when something breaks. Guess!'],
  Whispers: ['Sleeping baby', 'Everybody has to whisper.'],
  Pirates: ['Pirate day', 'Everybody has to talk like a pirate. Arr!'],
  NoNames: ['No names', 'Nobody may say the name of a machine. Describe it!'],
  Opera: ['Opera night', 'Everybody has to sing.'],
};

const newsOf = ({ game, players, you }) => {
  const { last } = game;
  if (!last) return 'Tell the others what breaks!';
  if (last.news === 'Moved') return game.event === 'MovingDay' ? 'Moving day! You have other machines now.' : 'Whoosh! You have other pages now.';
  if (last.news === 'AlarmOff') return 'The alarm is off. Well done, everyone!';
  if (last.news === 'AlarmMissed') return 'The alarm blew a fuse. Somebody was missing!';
  const name = last.seat === you ? 'You' : players[last.seat].name;
  if (last.news === 'Fixed') return `${name} fixed the ${last.machine}!`;
  if (last.news === 'AlarmWrong') return `${name} pressed the wrong button!`;
  if (last.news === 'Wrong') return `${name} did the wrong thing to the ${last.machine}.`;
  return `Too late! The ${last.machine} blew a fuse.`;
};

const Breakdown = ({ breakdown }) => (
  <div className={`breakdown ${breakdown ? 'broken' : ''}`}>
    {breakdown ? (
      <>
        <p>The <strong>{breakdown.machine}</strong> is <strong>{breakdown.symptom}</strong>!</p>
        <p className="muted">Tell everyone</p>
        <i style={{ width: `${(breakdown.secondsLeft / breakdown.seconds) * 100}%` }} className={breakdown.secondsLeft < 10 ? 'late' : ''} aria-hidden="true" />
      </>
    ) : <p className="muted">All quiet on your side. Help the others!</p>}
  </div>
);

const AlarmPanel = ({ alarm, players, you }) => {
  const missing = players.filter((_, seat) => !alarm.pressed[seat]).map(({ name }) => name);
  return (
    <div className="breakdown broken alarm">
      <p><strong>Alarm!</strong> Everyone has to press {alarm.button ? <>the <strong>{alarm.button}</strong> button. Only you know that!</> : 'the same button. One of you knows which.'}</p>
      <p className="muted">{alarm.pressed[you] ? `Waiting for ${new Intl.ListFormat('en').format(missing)}` : 'The repairs wait for you'}: {alarm.secondsLeft} s</p>
    </div>
  );
};

const ControlRoomTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const { shift, shifts, isBreak, power, done, goal, fixes, machines, pages, breakdown, last, repairs, alarm } = game;
  const [eventName, eventText] = EVENTS[game.event] ?? [];
  const isPlaying = !isBreak && !over;
  const broken = breakdown && `${breakdown.machine} ${breakdown.symptom}`;

  useEffect(() => {
    if (broken) play('last');
  }, [broken]);
  const hasAlarm = Boolean(alarm);
  useEffect(() => {
    if (hasAlarm) play('bad');
  }, [hasAlarm]);
  const news = last?.number;
  const isGood = ['Fixed', 'Moved', 'AlarmOff'].includes(last?.news);
  useEffect(() => {
    if (news) play(isGood ? 'press' : 'bad');
  }, [news, isGood]);

  const controls = over ? null : isBreak ? (
    <div className="buttons"><button className="button gold" onClick={() => act('next', { afterRound: shift })}>Start shift {shift}</button></div>
  ) : alarm ? (
    <div className="alarm-buttons" role="group" aria-label="Alarm">
      {alarm.buttons.map((name, i) => <button key={name} className={`button alarm-${name.toLowerCase()}`} disabled={alarm.pressed[you]} onClick={() => act('alarm', { button: i })}>{name}</button>)}
    </div>
  ) : (
    <ul className="repairs">
      {machines.map(({ id, name }) => (
        <li key={id} role="group" aria-label={name}>
          <p>{name}</p>
          <div>{fixes.map((fix, i) => <button key={fix} className="button" aria-label={`${fix} the ${name}`} onClick={() => act('repair', { machine: id, fix: i })}>{fix}</button>)}</div>
        </li>
      ))}
    </ul>
  );

  return (
    <Cabinet game={NAME} title={TITLE} options={<button className="button quiet" onClick={leave}>Leave</button>} controls={controls} outcome={over ? (winners.length > 0 ? 'win' : 'lose') : null}>
      <p className="hud shift-hud">
        <span>Shift {shift}/{shifts}</span>
        <span>Fixed {done}/{goal}</span>
        <span className={power <= 30 ? 'hurry' : ''}>Power {power}%</span>
      </p>
      <div className={`power ${power <= 30 ? 'low' : ''}`} aria-hidden="true"><i style={{ width: `${power}%` }} /></div>
      <p role="alert" className="error">{error}</p>
      {over && <RoomResult room={room} title={winners.length > 0 ? 'You kept the arcade open!' : 'Lights out! The arcade is closed.'} act={act} />}
      {isBreak && !over && (
        <div className="break">
          <h2>{shift === 1 ? 'Before you open' : `Shift ${shift - 1} is done!`}</h2>
          <p role="status">{shift === 1 ? 'Sit together, look at your own phone, and get ready to talk.' : 'Everyone has other machines, buttons and pages.'}</p>
          {eventName && <p className="shift-event"><strong>{eventName}.</strong> {eventText}</p>}
          <p>Your machines: <strong>{machines.map(({ name }) => name).join(', ')}</strong></p>
        </div>
      )}
      {isPlaying && eventName && <p className="shift-event"><strong>{eventName}</strong>{/^(Everybody|Nobody)/.test(eventText) && `: ${eventText}`}</p>}
      {isPlaying && (alarm ? <AlarmPanel alarm={alarm} players={players} you={you} /> : <Breakdown breakdown={breakdown} />)}
      {isPlaying && <p className="status" role="status">{newsOf(room)}</p>}
      {!over && (
        <section className="manual" aria-label="Your pages of the manual">
          <h2>Your pages of the manual</h2>
          <ul>{pages.map(({ symptom, fix }) => <li key={symptom}><span>If it&apos;s {symptom}</span> <strong>{fix} it</strong></li>)}</ul>
        </section>
      )}
      {over && (
        <ul className="hud tally" aria-label="Repairs">
          {players.map(({ name }, seat) => <li key={name}>{seat === you ? 'You' : name}: {repairs[seat]}</li>)}
        </ul>
      )}
    </Cabinet>
  );
};

const ControlRoomGame = () => <RoomGame name={NAME} title={TITLE} Table={ControlRoomTable} />;
export default ControlRoomGame;

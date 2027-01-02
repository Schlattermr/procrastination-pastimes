import { useEffect } from 'react';
import { play } from '../../audio/sound';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';

const NAME = 'kickthejukebox';
const TITLE = 'Kick the Jukebox';

const newsOf = ({ game, players, you }) => {
  const { last } = game;
  if (!last) return 'Shout out what breaks!';
  const name = last.seat === you ? 'You' : players[last.seat].name;
  if (last.news === 'Fixed') return `${name} fixed the ${last.machine}!`;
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

const JukeboxTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const { shift, shifts, isBreak, power, done, goal, fixes, machines, pages, breakdown, last, repairs } = game;
  const isPlaying = !isBreak && !over;
  const broken = breakdown && `${breakdown.machine} ${breakdown.symptom}`;

  useEffect(() => {
    if (broken) play('last');
  }, [broken]);
  const news = last?.number;
  const isGood = last?.news === 'Fixed';
  useEffect(() => {
    if (news) play(isGood ? 'press' : 'bad');
  }, [news, isGood]);

  const controls = over ? null : isBreak ? (
    <div className="buttons"><button className="button gold" onClick={() => act('next', { afterRound: shift })}>Start shift {shift}</button></div>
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
      <p className="hud">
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
          <p role="status">{shift === 1 ? 'Sit together, look at your own phone, and get ready to shout.' : 'Everyone has new machines, and the manual has changed.'}</p>
          <p>Your machines: <strong>{machines.map(({ name }) => name).join(', ')}</strong></p>
        </div>
      )}
      {isPlaying && <Breakdown breakdown={breakdown} />}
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

const KickTheJukeboxGame = () => <RoomGame name={NAME} title={TITLE} Table={JukeboxTable} />;
export default KickTheJukeboxGame;

import { useEffect, useState } from 'react';
import { play } from '../../audio/sound';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';

const NAME = 'jury';
const TITLE = 'The Jury';

// What kind of speech it takes
const KINDS = {
  Argument: ['Argument', 'Defend your side, whatever you really think.'],
  Pitch: ['Sales pitch', 'Sell it! The jury wants to buy only one.'],
  Excuse: ['Excuse', 'Explain yourself, and make the jury believe it.'],
  Farewell: ['Farewell speech', 'Say a moving goodbye to it.'],
  Interview: ['Job interview', 'You are the candidate. Get yourself hired!'],
};

const Side = ({ room, side, number }) => {
  const { players, you } = room;
  const { speaker, stage } = room.game;
  const isYou = side.seat === you;
  const isSpeaking = speaker === side.seat && stage.endsWith('Plea');
  return (
    <li className={`court-side ${isSpeaking ? 'speaking' : ''}`}>
      <p className="court-name">{isYou ? 'You' : players[side.seat].name}{number === 0 ? ' first' : ' second'}</p>
      <p className="court-claim">{side.claim}</p>
      {side.word && <p>{isYou ? 'Your secret word' : 'Secret word'}: <strong>{side.word}</strong></p>}
      {side.votes !== null && <p className="court-votes">{side.votes} {side.votes === 1 ? 'vote' : 'votes'}{side.used && ', +1 for the word'}</p>}
    </li>
  );
};

const statusOf = ({ game, players, you }) => {
  const { stage, speaker, sides, voted, objection } = game;
  const isLawyer = sides.some(({ seat }) => seat === you);
  if (stage === 'Result') return 'The jury has spoken.';
  if (stage === 'Vote') {
    const busy = players.filter((_, seat) => !voted[seat] && sides.every((side) => side.seat !== seat)).map(({ name }) => name);
    return isLawyer || voted[you] ? `Waiting for the jury: ${new Intl.ListFormat('en').format(busy)}` : 'Who made the better case?';
  }
  if (stage.endsWith('Plea') && objection) return `${objection.seat === you ? 'You object' : `${players[objection.seat].name} objects`}!`;
  if (stage.endsWith('Plea')) return speaker === you ? 'Talk! Slip your secret word in without being obvious.' : `${players[speaker].name} has the floor. Listen closely!`;
  return speaker === you ? "You're up. Press the button, then argue out loud." : `${players[speaker].name} is getting ready.`;
};

// Gets a new key for every case, so nothing stays ticked
const Ballot = ({ room, act }) => {
  const { sides } = room.game;
  const [choice, setChoice] = useState(null);
  const [heard, setHeard] = useState([false, false]);
  const nameOf = (side) => room.players[side.seat].name;

  const submit = (e) => {
    e.preventDefault();
    act('vote', { side: choice, firstSaidIt: heard[0], secondSaidIt: heard[1] });
  };
  return (
    <form className="ballot" onSubmit={submit}>
      <div className="buttons" role="group" aria-label="Your vote">
        {sides.map((side, i) => (
          <button key={side.seat} type="button" className="button" aria-pressed={choice === i} onClick={() => setChoice(i)}>{nameOf(side)}</button>
        ))}
      </div>
      {sides.map((side, i) => (
        <label key={side.seat} className="court-heard">
          <input type="checkbox" checked={heard[i]} onChange={(e) => setHeard(heard.map((old, j) => (j === i ? e.target.checked : old)))} />
          {nameOf(side)} said “{side.word}”
        </label>
      ))}
      <button className="button gold" disabled={choice === null}>Vote</button>
    </form>
  );
};

const CourtTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const { stage, number, count, secondsLeft, speaker, sides, scores, voted, twist, objection } = game;
  const [kind, hint] = KINDS[game.kind];
  const isJuror = sides.every(({ seat }) => seat !== you);
  const isPlea = stage.endsWith('Plea');

  useEffect(() => {
    if (stage === 'Result') play('last');
    else if (number > 1 || stage !== 'Ready') play('press');
  }, [stage, number]);
  const hasObjection = Boolean(objection);
  useEffect(() => {
    if (hasObjection) play('bad');
  }, [hasObjection]);

  const controls = over ? null
    : stage === 'Result' ? <div className="buttons"><button className="button gold" onClick={() => act('next', { afterRound: number })}>{number === count ? 'Finish' : 'Next case'}</button></div>
      : speaker === you ? <div className="buttons"><button className="button gold" onClick={() => act('go', { stage })}>{isPlea ? 'I rest my case' : 'Start my plea'}</button></div>
        : stage === 'Vote' && isJuror && !voted[you] ? <Ballot key={number} room={room} act={act} />
          : isPlea && isJuror && !objection ? <div className="buttons"><button className="button" onClick={() => act('object')}>Objection!</button></div> : null;

  const names = winners.map((seat) => (seat === you ? 'You' : players[seat].name));
  return (
    <Cabinet game={NAME} title={TITLE} options={<button className="button quiet" onClick={leave}>Leave</button>} controls={controls} outcome={winners.includes(you) ? 'win' : over ? 'lose' : null}>
      <p className="hud">
        <span>Case {number} of {count}</span>
        {secondsLeft !== null && <span className={secondsLeft <= 5 ? 'hurry' : ''} role="timer">{secondsLeft} s</span>}
      </p>
      <p role="alert" className="error">{error}</p>
      {over && <RoomResult room={room} title={`${new Intl.ListFormat('en').format(names)} won the most arguments!`} act={act} />}
      {!over && (
        <>
          <p className="court-kind"><strong>{kind}.</strong> {hint}</p>
          <h2 className="court-question">{game.question}</h2>
          {twist && <p className="court-twist"><strong>Twist:</strong> {twist}</p>}
          <p className="status" role="status">{statusOf(room)}{objection && <strong className="court-objection">“{objection.text}”</strong>}</p>
          <ol className="court">{sides.map((side, i) => <Side key={side.seat} room={room} side={side} number={i} />)}</ol>
        </>
      )}
      <ul className="hud tally" aria-label="Points">
        {players.map(({ name }, seat) => <li key={name} className={winners.includes(seat) ? 'turn' : ''}>{seat === you ? 'You' : name}: {scores[seat]}</li>)}
      </ul>
    </Cabinet>
  );
};

const JuryGame = () => <RoomGame name={NAME} title={TITLE} Table={CourtTable} />;
export default JuryGame;

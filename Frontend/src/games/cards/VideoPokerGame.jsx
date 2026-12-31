import { useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { BetPicker, waitingFor } from './BlackjackGame';
import Cabinet from '../shared/Cabinet';
import PlayingCard from './PlayingCard';
import { Earned } from '../../pages/RecordPage';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const Prizes = ({ prizes, handName }) => (
  <ol className="prizes" aria-label="Prizes, times your bet">
    {prizes.map(({ name, pays }) => (
      <li key={name} className={name === handName ? 'hit' : ''}><span>{name}</span><span>{pays}</span></li>
    ))}
  </ol>
);

const Hand = ({ hand, holding, paid, bet, held, toggle }) => (
  <>
    <div className="hand draw-hand">
      {hand.length === 0 && [0, 1, 2, 3, 4].map((i) => <div key={i} className="slot" />)}
      {hand.map((card, i) => (
        <div key={i} className="held-card">
          {holding
            ? <PlayingCard card={card} className={held.includes(i) ? 'selected' : ''} onClick={() => toggle(i)} aria-pressed={held.includes(i)} />
            : <PlayingCard card={card} className={paid ? 'winner' : ''} />}
          <span className="hold">{held.includes(i) && 'Hold'}</span>
        </div>
      ))}
    </div>
    {hand.length > 0 && <p className="muted">Bet {bet}</p>}
  </>
);

const DrawButton = ({ held, onClick }) => (
  <div className="buttons"><button className="button" onClick={onClick}>{held.length === 5 ? 'Keep all' : `Draw ${5 - held.length}`}</button></div>
);

const HOLD = 'Tap the cards you want to hold, then draw.';
const paidText = ({ paid, handName }) => (paid ? `${handName}! You win ${paid}.` : 'No prize this time.');
const toggled = (held, i) => (held.includes(i) ? held.filter((other) => other !== i) : [...held, i]);

const SoloVideoPoker = ({ leave }) => {
  const { game, error, newGame, act } = useGame('videopoker');
  const [chosenBet, setChosenBet] = useState(50);
  const [held, setHeld] = useState([]);

  if (!game) return <Cabinet game="videopoker" title="Video Poker"><p className="status" role="status">{error || 'Dealing…'}</p></Cabinet>;

  const { chips, target, bet, hand, holding, handName, paid, prizes, won, lost } = game;
  const outcome = won ? 'win' : lost ? 'lose' : null;
  const draw = async () => {
    await act('draw', { held });
    setHeld([]);
  };

  let status = 'Choose your bet.';
  if (holding) status = HOLD;
  else if (hand.length > 0) status = paidText(game);

  return (
    <Cabinet
      game="videopoker"
      title="Video Poker"
      outcome={outcome}
      options={<><button className="button quiet" onClick={newGame}>New game</button><button className="button quiet" onClick={leave}>Leave</button></>}
      controls={!outcome && (holding
        ? <DrawButton held={held} onClick={draw} />
        : <BetPicker chips={chips} chosen={chosenBet} onChoose={setChosenBet} onDeal={(amount) => act('deal', { bet: amount })} />)}
      facts={{ target }}
    >
      <p className="hud"><span>Chips: {chips}</span><span>Goal: {target}</span></p>
      <Prizes prizes={prizes} handName={handName} />
      <p className="status" role="status">{error || status}</p>
      <Hand hand={hand} holding={holding} paid={paid} bet={bet} held={held} toggle={(i) => setHeld(toggled(held, i))} />
      {outcome && (
        <div className="panel result" role="alert">
          <h2>{won ? 'You beat the machine!' : 'You\u2019re out of chips.'}</h2>
          <Earned won={won} />
          <button className="button" onClick={newGame}>Play again</button>
        </div>
      )}
    </Cabinet>
  );
};

// Everyone at their own machine, one hand at a time
const VideoPokerTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const { round, rounds, prizes, seats } = game;
  const [chosenBet, setChosenBet] = useState(50);
  const [held, setHeld] = useState([]);
  const [sending, setSending] = useState(false);
  const me = seats[you];
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);
  const isDeciding = ({ playing, finished }) => !over && playing && !finished;

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    if (await act(action, body)) setHeld([]);
    setSending(false);
  };

  const { outcome, title } = outcomeOf(room, nameOf);
  const isAwaited = (i) => !players[i].computer && isDeciding(seats[i]); // Computers only wait for people
  const waiting = waitingFor(players, isAwaited);
  let status = me.hand.length ? paidText(me) : '';
  if (me.holding) status = HOLD;
  else if (!me.playing) status = `You're out of chips. ${waiting}`;
  else status += isDeciding(me) ? ' Place your bet.' : ` ${waiting}`;

  let controls = null;
  if (me.holding) controls = <DrawButton held={held} onClick={() => send('draw', { held })} />;
  else if (isDeciding(me)) controls = <BetPicker chips={me.chips} chosen={chosenBet} onChoose={setChosenBet} onDeal={(bet) => send('deal', { bet })} />;

  return (
    <Cabinet
      game="videopoker"
      title="Video Poker"
      outcome={outcome}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={controls}
      facts={{ rounds }}
    >
      <p className="hud"><span>Round {round} of {rounds}</span><span>Chips: {me.chips}</span></p>
      <div className="seats">
        {seats.map((seat, i) => i !== you && (
          <section key={i} className={`seat talks ${isAwaited(i) ? 'turn' : ''}`} aria-label={nameOf(i)}>
            <strong className="seat-name">{nameOf(i)}</strong>
            <span className="count">{seat.chips}</span>
            <span className="muted">
              {!seat.playing && 'Out of chips'}
              {seat.playing && seat.holding && `Bet ${seat.bet}, choosing…`}
              {seat.playing && !seat.holding && seat.hand.length > 0 && (seat.paid ? `${seat.handName}: +${seat.paid}` : `Lost ${seat.bet}`)}
            </span>
            {players[i].away && <span className="muted">Away: computer is playing</span>}
          </section>
        ))}
      </div>
      <Prizes prizes={prizes} handName={me.handName} />
      <p className="status" role="status">{error || (!over && status)}</p>
      {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
      <Hand hand={me.hand} holding={me.holding} paid={me.paid} bet={me.bet} held={held} toggle={(i) => setHeld(toggled(held, i))} />
    </Cabinet>
  );
};

const VideoPokerGame = () => (
  <RoomGame name="videopoker" title="Video Poker" api="videopokertable" Table={VideoPokerTable} Solo={SoloVideoPoker} soloText="You against the machine: turn 500 chips into 1,000." />
);

export default VideoPokerGame;

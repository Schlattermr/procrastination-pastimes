import { useEffect, useState } from 'react';
import Cabinet from '../shared/Cabinet';
import PlayingCard from './PlayingCard';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const FIRST_MS = 650;
const BOTH_MS = 1150;

const MemoryTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [seen, setSeen] = useState(game.turnCount); // Turns that were already shown
  const [step, setStep] = useState(1); // Cards that are up in the turn being shown
  const [sending, setSending] = useState(false);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);

  if (game.turnCount < seen) setSeen(game.turnCount); // A new game

  // Show what the others did one card at a time. Your own first card is already up.
  const next = game.turns.find(({ number }) => number > seen);
  const both = next && (step === 2 || next.seat === you);
  const number = next?.number;
  useEffect(() => {
    if (!number) return undefined;
    const timer = setTimeout(() => {
      if (both) setSeen(number);
      setStep(both ? 1 : 2);
    }, both ? BOTH_MS : FIRST_MS);
    return () => clearTimeout(timer);
  }, [number, both]);

  const up = new Map((next ? next.cards.slice(0, both ? 2 : 1) : [game.pick].filter(Boolean)).map(({ index, card }) => [index, card]));
  const isTaken = (one) => one && one.turn <= seen;
  const yourTurn = !next && game.turn === you;
  const finished = over && !next;

  const flip = async (index) => {
    if (!yourTurn || sending || up.has(index)) return;
    setSending(true);
    await act('flip', { index });
    setSending(false);
  };

  let { outcome, title } = outcomeOf(room, nameOf);
  if (game.limit) {
    outcome = room.winners.length ? 'win' : 'lose';
    title = `All pairs in ${game.turnCount} turns${outcome === 'win' ? '!' : `. Try for ${game.limit}.`}`;
  }

  let status = '';
  if (yourTurn) status = 'Your turn. Turn over two cards.';
  else if (!over) status = `${nameOf(game.turn)} is next…`; // Afterwards it's nobody's turn
  if (next) status = both ? `${nameOf(next.seat)} ${next.match ? 'found a pair!' : `${next.seat === you ? 'have' : 'has'} no match.`}` : `${nameOf(next.seat)} ${next.seat === you ? 'turn' : 'turns'} over a card…`;
  else if (yourTurn && game.pick) status = 'Where is its match?';

  // Pairs that are still being shown don't count yet
  const scoreOf = (seat) => game.taken.filter((one) => isTaken(one) && one.seat === seat).length / 2;

  return (
    <Cabinet
      game="memory"
      title="Memory Match"
      outcome={finished ? outcome : null}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      facts={{ limit: game.limit }}
    >
      {game.limit
        ? <p className="hud"><span>Turns: {game.turnCount} of {game.limit}</span><span>Pairs: {scoreOf(you)}</span></p>
        : (
          <ul className="hud tally" aria-label="Pairs">
            {players.map((player, seat) => <li key={seat} className={!finished && (next ? next.seat : game.turn) === seat ? 'turn' : ''}>{nameOf(seat)}: {scoreOf(seat)}</li>)}
          </ul>
        )}
      <p className="status" role="status">{error || (!finished && status)}</p>
      {finished && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
      <div className="memory-board">
        {game.taken.map((one, i) => {
          const face = isTaken(one) ? one.card : up.get(i);
          return face
            ? <PlayingCard key={i} card={face} className={isTaken(one) ? 'taken' : both && next.match ? 'winner' : ''} />
            : <PlayingCard key={i} card={null} label={`Card ${i + 1}, face down`} onClick={() => flip(i)} aria-disabled={!yourTurn} />;
        })}
      </div>
    </Cabinet>
  );
};

const MemoryGame = () => <RoomGame name="memory" title="Memory Match" Table={MemoryTable} />;
export default MemoryGame;

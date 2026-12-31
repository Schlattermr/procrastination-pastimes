import { useEffect, useState } from 'react';
import Cabinet from './Cabinet';
import PlayingCard from './PlayingCard';
import RoomGame, { RoomResult } from './RoomGame';

const REVEAL_MS = 2000;

// Stays with the card when others are played, so only the new card is dealt in. The number tells two jokers apart.
const keyOf = (hand, i) => {
  const same = (card) => card.number === hand[i].number && card.suit === hand[i].suit;
  return `${hand[i].number}-${hand[i].suit}-${hand.slice(0, i).filter(same).length}`;
};

const StandoffGame = () => <RoomGame name="standoff" title="Standoff" Table={StandoffTable} />;

const StandoffTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const lastNumber = game.lastRound?.number ?? 0;
  const [seenRound, setSeenRound] = useState(lastNumber); // Rounds whose result has already been shown
  const [sending, setSending] = useState(false);

  // A new game starts counting from zero again
  if (lastNumber < seenRound) setSeenRound(lastNumber);

  const revealing = lastNumber > seenRound;
  useEffect(() => {
    if (!revealing) return undefined;
    const timer = setTimeout(() => setSeenRound(lastNumber), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [revealing, lastNumber]);

  const showRound = game.lastRound && (revealing || over);
  const plays = showRound ? game.lastRound.plays : game.table;
  const yourTurn = !showRound && game.turn === you;
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);

  const play = async (handIndex) => {
    if (!yourTurn || sending) return;
    setSending(true);
    await act('play', { handIndex });
    setSending(false);
  };

  let status;
  if (showRound) {
    const { winner, cardsWon } = game.lastRound;
    status = winner === null
      ? 'War! Everyone adds face-down cards. Next round takes the pot.'
      : `${nameOf(winner)} ${winner === you ? 'take' : 'takes'} ${cardsWon} cards.`;
  } else if (!yourTurn) {
    status = `Waiting for ${nameOf(game.turn)}…`;
  } else if (game.table.length === 0) {
    status = 'You lead. The others see your card before they answer.';
  } else {
    status = 'Your turn. Beat the cards on the table, or give up a low one?';
  }

  const won = winners.length === 1 && winners[0] === you;
  let resultTitle = "It's a draw!";
  if (won) resultTitle = 'You won the standoff!';
  else if (winners.length === 1) resultTitle = `${nameOf(winners[0])} won the standoff.`;

  const finished = over && !revealing;
  let outcome = null;
  if (finished && won) outcome = 'win';
  else if (finished && winners.length === 1) outcome = 'lose';

  return (
    <Cabinet
      game="standoff"
      title="Standoff"
      outcome={outcome}
      options={<button className="button quiet" onClick={leave}>Leave game</button>}
      controls={!finished && (
        <div className={`hand mine ${yourTurn ? '' : 'waiting'}`} aria-label="Your hand" role="group">
          {game.hand.map((card, i) => (
            <PlayingCard key={keyOf(game.hand, i)} card={card} onClick={() => play(i)} aria-disabled={!yourTurn} />
          ))}
        </div>
      )}
      rules={<Rules players={players.length} cardsInPlay={game.cardsInPlay} />}
    >
      <p className="hud"><span>Pot: {game.pot}</span><span>Deck: {game.deckCount}</span></p>

      <div className="seats">
        {players.map((player, seat) => {
          const played = plays.find((p) => p.seat === seat);
          const won = showRound && game.lastRound.winner === seat;
          return (
            <section key={seat} className={`seat ${!showRound && game.turn === seat ? 'turn' : ''}`} aria-label={nameOf(seat)}>
              <strong className="seat-name">{nameOf(seat)}{room.solo || seat !== you ? '' : ` (${player.name})`}</strong>
              {played ? <PlayingCard card={played.card} className={won ? 'winner' : ''} /> : <div className="slot" />}
              <span>{game.scores[seat]} captured</span>
              {player.away && <span className="muted">Away: computer is playing</span>}
            </section>
          );
        })}
      </div>

      <p className="status" role="status">{error || status}</p>

      {finished && <RoomResult room={room} title={resultTitle} won={won} act={act} />}
    </Cabinet>
  );
};

const Rules = ({ players, cardsInPlay }) => (
  <details className="rules">
    <summary>How to play</summary>
    <ul>
      <li>
        Capture the most cards to win. The game ends early once nobody can catch the leader
        {players === 2 && `, which here means ${cardsInPlay / 2 + 1} cards`}.
      </li>
      <li>The leader plays first, face up. The others take turns answering. The highest card takes them all.</li>
      <li>Whoever wins the round leads the next one, so winning costs you the advantage.</li>
      <li>Aces are the lowest card, unless someone plays a joker in the same round. Then an ace beats everything.</li>
      <li>A tie for highest means war: everyone adds up to two face-down cards, and the next round takes the whole pot.</li>
    </ul>
  </details>
);

export default StandoffGame;

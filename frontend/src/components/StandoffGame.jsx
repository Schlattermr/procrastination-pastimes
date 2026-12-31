import { useEffect, useState } from 'react';
import PlayingCard from './PlayingCard';
import RoomGame, { RoomResult } from './RoomGame';

const REVEAL_MS = 2000;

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
    status = `Waiting for ${nameOf(game.turn)}...`;
  } else if (game.table.length === 0) {
    status = 'You lead. The others see your card before they answer.';
  } else {
    status = 'Your turn. Beat the cards on the table, or give up a low one?';
  }

  const won = winners.length === 1 && winners[0] === you;
  let resultTitle = "It's a draw!";
  if (won) resultTitle = 'You won the standoff!';
  else if (winners.length === 1) resultTitle = `${nameOf(winners[0])} won the standoff.`;

  return (
    <div className="table-game">
      <div className="toolbar">
        <h1>Standoff</h1>
        <button className="button quiet" onClick={leave}>Leave game</button>
      </div>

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

      <p className="pot">Pot <strong>{game.pot}</strong></p>
      <p className="status" role="status">{error || status}</p>

      {over && !revealing ? (
        <RoomResult room={room} title={resultTitle} won={won} act={act} />
      ) : (
        <div className={`hand mine ${yourTurn ? '' : 'waiting'}`} aria-label="Your hand">
          {game.hand.map((card, i) => (
            <PlayingCard key={`${card.number}-${card.suit}-${i}`} card={card} onClick={() => play(i)} aria-disabled={!yourTurn} />
          ))}
        </div>
      )}
      <p className="muted">{game.deckCount} cards left in each deck</p>
      <Rules players={players.length} cardsInPlay={game.cardsInPlay} />
    </div>
  );
};

const Rules = ({ players, cardsInPlay }) => (
  <details className="panel rules">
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

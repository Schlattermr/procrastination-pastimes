import { useState } from 'react';
import { useReveal } from '../../hooks/useRoom';
import Cabinet from '../shared/Cabinet';
import PlayingCard from './PlayingCard';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

// Stays with the card when others are played, so only the new card is dealt in. The number tells two jokers apart.
const keyOf = (hand, i) => {
  const same = (card) => card.number === hand[i].number && card.suit === hand[i].suit;
  return `${hand[i].number}-${hand[i].suit}-${hand.slice(0, i).filter(same).length}`;
};

const StandoffGame = () => <RoomGame name="standoff" title="Standoff" Table={StandoffTable} />;

const StandoffTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const revealing = useReveal(game.lastRound?.number ?? 0);
  const [sending, setSending] = useState(false);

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

  const { outcome, title } = outcomeOf(room, nameOf);
  const finished = over && !revealing;

  return (
    <Cabinet
      game="standoff"
      title="Standoff"
      outcome={finished ? outcome : null}
      options={<button className="button quiet" onClick={leave}>Leave game</button>}
      controls={!finished && (
        <div className={`hand mine ${yourTurn ? '' : 'waiting'}`} aria-label="Your hand" role="group">
          {game.hand.map((card, i) => (
            <PlayingCard key={keyOf(game.hand, i)} card={card} onClick={() => play(i)} aria-disabled={!yourTurn} />
          ))}
        </div>
      )}
      facts={{ players: players.length, cardsInPlay: game.cardsInPlay }}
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

      {finished && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
    </Cabinet>
  );
};

export default StandoffGame;

import { useState } from 'react';
import { useReveal } from '../../hooks/useRoom';
import Cabinet from '../shared/Cabinet';
import PlayingCard, { cardName } from './PlayingCard';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const HeartsTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [chosen, setChosen] = useState([]); // Cards to pass, as places in your hand
  const [sending, setSending] = useState(false);
  const revealing = useReveal(game.lastTrick?.number ?? 0);
  const finished = over && !revealing;
  const showTrick = revealing || over;
  const plays = showTrick ? game.lastTrick.plays : game.table;
  const passing = game.passTo !== null && !revealing;
  const mustPass = passing && !game.hasPassed;
  const yourTurn = !showTrick && !passing && game.turn === you;
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    await act(action, body);
    setChosen([]);
    setSending(false);
  };
  const click = (i) => {
    if (yourTurn && game.hand[i].allowed) send('play', { handIndex: i });
    else if (mustPass && chosen.includes(i)) setChosen(chosen.filter((other) => other !== i));
    else if (mustPass && chosen.length < 3) setChosen([...chosen, i]);
  };

  let status;
  if (showTrick) {
    const { winner, points } = game.lastTrick;
    status = `${nameOf(winner)} ${winner === you ? 'take' : 'takes'} the trick${points ? ` and ${points} ${points === 1 ? 'point' : 'points'}` : ''}.`;
  } else if (mustPass) {
    status = `Choose three cards to give to ${nameOf(game.passTo)}.`;
  } else if (passing) {
    status = 'Waiting for the others to pass their cards…';
  } else if (!yourTurn) {
    status = `Waiting for ${nameOf(game.turn)}…`;
  } else if (game.table.length === 0) {
    status = game.hand.length === 13 ? 'You have the two of clubs, so you start.' : 'You lead.';
  } else {
    status = 'Your turn.';
  }
  const news = !showTrick && game.table.length < 4 && game.hand.length === 13 && game.received && !passing;
  const { outcome, title } = outcomeOf(room, nameOf);

  return (
    <Cabinet
      game="hearts"
      title="Hearts"
      outcome={finished ? outcome : null}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={!finished && game.hand.length > 0 && (
        <>
          {mustPass && (
            <div className="buttons">
              <button className="button" disabled={chosen.length !== 3 || sending} onClick={() => send('pass', { handIndexes: chosen })}>Pass {chosen.length} of 3</button>
            </div>
          )}
          <div className="hand-space">
            <div className={`hand mine many ${yourTurn || mustPass ? '' : 'waiting'}`} style={{ '--n': game.hand.length }} aria-label="Your hand" role="group">
              {game.hand.map(({ card, allowed }, i) => (
                <PlayingCard
                  key={`${card.number}-${card.suit}`}
                  card={card}
                  className={`${yourTurn && !allowed ? 'unfit' : ''} ${mustPass && chosen.includes(i) ? 'selected' : ''}`}
                  onClick={() => click(i)}
                  aria-disabled={!mustPass && !(yourTurn && allowed)}
                  aria-pressed={mustPass ? chosen.includes(i) : undefined}
                />
              ))}
            </div>
          </div>
        </>
      )}
      facts={{ limit: game.limit }}
    >
      <p className="hud"><span>Hand {game.handNumber}</span><span>{game.heartsBroken ? 'Hearts are broken' : 'Hearts not broken'}</span><span>Ends at {game.limit}</span></p>
      <div className="seats four">
        {players.map((player, seat) => {
          const played = plays.find((play) => play.seat === seat);
          return (
            <section key={seat} className={`seat ${!showTrick && !passing && game.turn === seat ? 'turn' : ''}`} aria-label={nameOf(seat)}>
              <strong className="seat-name">{nameOf(seat)}{room.solo || seat !== you ? '' : ` (${player.name})`}</strong>
              {played ? <PlayingCard card={played.card} className={showTrick && game.lastTrick.winner === seat ? 'winner' : ''} /> : <div className="slot" />}
              <span>{game.scores[seat]} points{!over && game.points[seat] > 0 && ` +${game.points[seat]}`}</span>
              {player.away && <span className="muted">Away: computer is playing</span>}
            </section>
          );
        })}
      </div>
      <p className="status" role="status">{error || status}</p>
      {news && <p>You were given the {game.received.map(cardName).join(', the ')}.</p>}
      {passing && game.lastHand && <p>Last hand: {game.lastHand.map((points, seat) => `${nameOf(seat)} ${points}`).join(', ')}.</p>}
      {finished && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
    </Cabinet>
  );
};

const HeartsGame = () => <RoomGame name="hearts" title="Hearts" Table={HeartsTable} />;
export default HeartsGame;

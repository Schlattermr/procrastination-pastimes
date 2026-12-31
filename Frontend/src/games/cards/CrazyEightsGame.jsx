import { useState } from 'react';
import Cabinet from '../shared/Cabinet';
import PixelArt from '../../components/PixelArt';
import PlayingCard, { cardName, SUITS } from './PlayingCard';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const describe = ({ played, chosen, drew }) => {
  if (!played) return drew ? 'Drew a card' : 'Passed';
  return `${drew ? 'Drew, then played' : 'Played'} the ${cardName(played)}${chosen === null ? '' : `, wants ${SUITS[chosen]}`}`;
};

const CrazyEightsTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [eight, setEight] = useState(null); // The eight that's waiting for its suit, as a place in your hand
  const [sending, setSending] = useState(false);
  const yourTurn = game.turn === you;
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);
  const choosing = yourTurn && game.hand[eight]?.card.number === 8;

  const send = async (action, body) => {
    if (!yourTurn || sending) return;
    setEight(null);
    setSending(true);
    await act(action, body);
    setSending(false);
  };
  const play = (handIndex) => {
    if (!game.hand[handIndex].fits) return;
    if (game.hand[handIndex].card.number === 8) setEight(handIndex === eight ? null : handIndex);
    else send('play', { handIndex });
  };

  const { outcome, title } = outcomeOf(room, nameOf);
  let status = '';
  if (yourTurn) status = `Play a ${game.top.number === 8 ? '' : 'matching number, a '}${SUITS[game.suit].slice(0, -1)} or an eight.`;
  else if (!over) status = `Waiting for ${nameOf(game.turn)}…`; // Afterwards it's nobody's turn
  if (choosing) status = 'Which suit comes next?';
  else if (yourTurn && game.hasDrawn) status = 'That one fits. Play a card, or keep it.';
  else if (yourTurn && !game.hand.some(({ fits }) => fits)) status = 'Nothing fits. Draw a card.';

  return (
    <Cabinet
      game="crazyeights"
      title="Crazy Eights"
      outcome={outcome}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={!over && (
        <>
          <div className="buttons">
            {choosing ? SUITS.map((suit, i) => (
              <button key={suit} className={`button suit ${suit}`} aria-label={suit} onClick={() => send('play', { handIndex: eight, suit: i })}><PixelArt name={suit} /></button>
            )) : (
              <button className="button" disabled={!yourTurn} onClick={() => send(game.hasDrawn ? 'keep' : 'draw', {})}>{game.hasDrawn ? 'Keep it' : 'Draw'}</button>
            )}
          </div>
          <div className="hand-space">
            <div className={`hand mine many ${yourTurn ? '' : 'waiting'}`} style={{ '--n': game.hand.length }} aria-label="Your hand" role="group">
              {game.hand.map(({ card, fits }, i) => (
                <PlayingCard key={`${card.number}-${card.suit}`} card={card} className={`${yourTurn && !fits ? 'unfit' : ''} ${choosing && eight === i ? 'selected' : ''}`} onClick={() => play(i)} aria-disabled={!fits} />
              ))}
            </div>
          </div>
        </>
      )}
    >
      <div className="seats">
        {players.map((player, seat) => seat !== you && (
          <section key={seat} className={`seat talks ${game.turn === seat ? 'turn' : ''}`} aria-label={player.name}>
            <strong className="seat-name">{player.name}</strong>
            <span className="count">{game.seats[seat].cards} {game.seats[seat].cards === 1 ? 'card' : 'cards'}</span>
            <span className="muted">{game.seats[seat].last && describe(game.seats[seat].last)}</span>
            {player.away && <span className="muted">Away: computer is playing</span>}
          </section>
        ))}
      </div>
      <div className="hand piles">
        {game.stockCount > 0
          ? <PlayingCard card={null} label={`Stock, ${game.stockCount} cards`} {...(yourTurn && !game.hasDrawn && { onClick: () => send('draw', {}) })} />
          : <div className="slot" />}
        <PlayingCard key={`${game.top.number}-${game.top.suit}`} card={game.top} />
        <div className={`wanted ${SUITS[game.suit]}`}><PixelArt name={SUITS[game.suit]} /><span>{SUITS[game.suit]}</span></div>
      </div>
      <p className="status" role="status">{error || (!over && status)}</p>
      {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
    </Cabinet>
  );
};

const CrazyEightsGame = () => <RoomGame name="crazyeights" title="Crazy Eights" Table={CrazyEightsTable} />;
export default CrazyEightsGame;

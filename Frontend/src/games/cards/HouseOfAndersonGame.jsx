import { useEffect, useState } from 'react';
import { play as playSound } from '../../audio/sound';
import PixelArt from '../../components/PixelArt';
import Cabinet from '../shared/Cabinet';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';
import HouseCard, { COLORS, houseName } from './HouseCard';

const same = (a, b) => a.face === b.face && a.color === b.color;
const cardsOf = (count) => `${count} ${count === 1 ? 'card' : 'cards'}`;

const Colors = ({ onPick }) => Object.entries(COLORS).map(([color, sign]) => (
  <button key={color} type="button" className={`button house-color ${color.toLowerCase()}`} onClick={() => onPick(color)}><PixelArt name={sign} /> {color}</button>
));

const HouseOfAndersonTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [picked, setPicked] = useState(null); // The card that still needs an answer, and the answers so far
  const [sending, setSending] = useState(false);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next after a round
  const me = game.seats[you];
  const yourTurn = game.turn === you;
  const taking = yourTurn && game.pending > 0;
  const stuck = yourTurn && !game.pickColor && !game.hand.some(({ fits }) => fits);

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    setPicked(null);
    await act(action, body);
    setSending(false);
  };

  // Others may have changed the table or your hand since you picked a card
  const held = picked && game.hand.find(({ card, fits, jumps }) => same(card, picked.card) && (fits || jumps));
  // The next thing to ask about a card, or null if it can be played
  const questionOf = ({ card, count, color, discard, target }, owned) => {
    if (owned > 1 && !count) return 'count';
    if (me.cards === (count ?? 1)) return null; // The last card doesn't do anything any more
    if (card.face === 'WildSweep' && !discard) return 'discard';
    if (!card.color && card.face !== 'ColorHunt' && !color) return 'color';
    if (card.face === 'Seven' && target === undefined) return 'target';
    return null;
  };
  const targets = [...players.keys()].filter((seat) => seat !== you && !game.seats[seat].isOut);
  const answer = (next, owned) => {
    const move = questionOf(next, owned) === 'target' && targets.length === 1 ? { ...next, target: targets[0] } : next;
    if (questionOf(move, owned)) setPicked(move);
    else send('play', { face: move.card.face, color: move.card.color, count: move.count ?? 1, chosen: move.color ?? null, discard: move.discard ?? null, target: move.target ?? null });
  };
  const choose = ({ card, count, fits, jumps }) => {
    if (!fits && !jumps) return;
    if (picked && same(picked.card, card)) setPicked(null);
    else answer({ card }, count);
  };
  const question = held && questionOf(picked, held.count);

  let status = `Waiting for ${nameOf(game.turn)}…`;
  if (me.isOut && !game.roundOver) status = 'You’re out, unless a zero brings you a smaller hand.';
  else if (yourTurn && game.pickColor) status = 'Color hunt! Pick a color, and draw until you find it.';
  else if (taking) status = stuck ? `You have to take ${game.pending} cards.` : `Pass on the ${game.pending} cards, or take them.`;
  else if (yourTurn) status = stuck ? 'Nothing fits. Draw a card.' : 'Your turn.';
  else if (game.hand.some(({ jumps }) => jumps)) status = 'You have the same card. Jump in!';
  if (question) {
    status = {
      count: picked.card.face.startsWith('Boomerang') ? 'Careful: two of these come back to you, unless you add another draw card.' : 'You have more than one of these.', discard: 'Which color do you throw away?', color: 'Which color comes next?', target: 'Who do you swap hands with?',
    }[question];
  }
  const lastOnes = game.roundOver ? [] : [...players.keys()].filter((seat) => game.seats[seat].cards === 1);
  const announced = game.events.findLast(({ kind }) => kind === 'OneLeft')?.number;
  useEffect(() => { if (announced) playSound('last'); }, [announced]);
  if (over) status = `${room.winners.map(nameOf).join(' and ')} won with the fewest points: ${game.seats[room.winners[0]]?.total}.`;
  else if (game.roundOver) status = game.roundWinner === you ? 'You win the round!' : `${nameOf(game.roundWinner)} wins the round.`;

  const { outcome } = outcomeOf(room, nameOf);
  const youLost = game.losers.includes(you);
  const lost = game.losers.map(nameOf).join(' and ');
  const news = ({ seat, kind, card, count, other, color }) => {
    const cards = card && `${count > 1 ? 'two ' : seat === you ? 'the ' : card.color === 'Orange' ? 'an ' : 'a '}${houseName(card)}${count > 1 ? ' cards' : ''}`;
    const extra = `${other === null ? '' : ` and swapped with ${other === you ? 'you' : nameOf(other)}`}${color ? `, ${color.toLowerCase()} is next` : ''}`;
    return {
      Played: `played ${cards}${extra}`, JumpedIn: `jumped in with ${cards}${extra}`, Drew: `drew ${cardsOf(count)}`, PickedColor: `picked ${color?.toLowerCase()}`,
      Out: seat === you ? 'are out!' : 'is out!', Back: seat === you ? 'are back in!' : 'is back in!',
      OneLeft: seat === you ? 'have one card left!' : 'has one card left!',
    }[kind];
  };

  return (
    <Cabinet
      game="anderson"
      title="House of Anderson"
      outcome={over ? (youLost ? 'lose' : outcome === 'win' ? 'win' : null) : null}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={!game.roundOver && (
        <>
          <div className="buttons">
            {question === 'count' ? [1, 2].map((count) => <button key={count} type="button" className={`button ${count === 1 ? 'quiet' : ''}`} onClick={() => answer({ ...picked, count }, held.count)}>Play {count === 1 ? 'one' : 'two'}</button>)
                : question === 'discard' ? <Colors onPick={(discard) => answer({ ...picked, discard }, held.count)} />
                  : question === 'color' ? <Colors onPick={(color) => answer({ ...picked, color }, held.count)} />
                    : question === 'target' ? targets.map((target) => <button key={target} type="button" className="button" onClick={() => answer({ ...picked, target }, held.count)}>{nameOf(target)} ({game.seats[target].cards})</button>)
                      : yourTurn && game.pickColor ? <Colors onPick={(color) => send('color', { color })} />
                        : <button type="button" className="button" disabled={!yourTurn || sending || (!taking && !stuck)} onClick={() => send('draw')}>{taking ? `Take ${game.pending}` : 'Draw'}</button>}
          </div>
          <div className={`house-hand ${yourTurn ? '' : 'waiting'} ${game.hand.length > 13 ? 'crowded' : ''}`} role="group" aria-label="Your hand">
            {game.hand.map((held) => (
              <HouseCard
                key={`${held.card.face}-${held.card.color}`}
                card={held.card}
                count={held.count}
                className={`${held.fits ? 'fits' : ''} ${held.jumps && !held.fits ? 'jumps' : ''} ${question && same(picked.card, held.card) ? 'selected' : ''}`}
                onClick={() => choose(held)}
                aria-disabled={!held.fits && !held.jumps}
              />
            ))}
          </div>
        </>
      )}
    >
      <p className="hud"><span>Round {game.round}</span><span>{me.total} points</span><span>{game.limit} loses</span></p>
      <div className="seats">
        {players.map((player, seat) => {
          const { cards, isOut, total, points } = game.seats[seat];
          if (seat === you && !game.roundOver) return null;
          return (
            <section key={seat} className={`seat house-seat ${game.turn === seat ? 'turn' : ''} ${isOut ? 'out' : ''} ${game.losers.includes(seat) ? 'loser' : ''}`} aria-label={player.name}>
              <strong className="seat-name">{nameOf(seat)}</strong>
              <span className={`count ${cards === 1 && !game.roundOver ? 'last-one' : ''}`}>{isOut ? 'Out' : cardsOf(cards)}</span>
              <span className="muted">{total} pts{game.roundOver && ` (+${points})`}</span>
              {player.away && <span className="muted">Away</span>}
            </section>
          );
        })}
      </div>
      <p className="status" role="status">{error || status}</p>
      {over && <RoomResult room={room} title={youLost ? `You lost with ${me.total} points.` : `${lost} lost with ${game.seats[game.losers[0]]?.total} points!`} won={outcome === 'win'} act={act} />}
      {game.roundOver && !over && (
        <div className="buttons round-next"><button type="button" className="button" disabled={sending} onClick={() => send('next', { afterRound: game.round })}>Next round</button></div>
      )}
      <div className="house-felt">
        <p className="one-left" role="status">{lastOnes.length > 0 && <span key={announced}>{lastOnes.map(nameOf).join(' and ')} {lastOnes.length > 1 || lastOnes[0] === you ? 'have' : 'has'} one card left!</span>}</p>
        <div className="house-table">
          <div className={`house-way ${game.clockwise ? '' : 'back'}`} role="img" aria-label={game.clockwise ? 'Play goes down the list of players' : 'Play goes up the list of players'}><PixelArt name="again" /></div>
          <HouseCard key={game.events.findLast(({ card }) => card)?.number ?? 0} card={game.top} className="top" />
          <div className={`house-next ${game.color.toLowerCase()}`}><PixelArt name={COLORS[game.color]} /><span>{game.color}</span></div>
          {game.pending > 0 && !game.roundOver && <strong className="house-pending" key={`plus-${game.pending}`}>+{game.pending}</strong>}
        </div>
        <ol className="house-news" aria-label="What happened">
          {game.events.slice(-4).map((event) => <li key={event.number}><strong>{nameOf(event.seat)}</strong> {news(event)}</li>)}
        </ol>
      </div>
    </Cabinet>
  );
};

const HouseOfAndersonGame = () => <RoomGame name="anderson" api="houseofanderson" title="House of Anderson" Table={HouseOfAndersonTable} />;
export default HouseOfAndersonGame;

import { useState } from 'react';
import Cabinet from './Cabinet';
import PlayingCard from './PlayingCard';
import RoomGame, { RoomResult } from './RoomGame';

const PokerGame = () => <RoomGame name="poker" title="Poker" Table={PokerTable} />;

const PokerTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners } = room;
  const [sending, setSending] = useState(false);
  const me = game.seats[you];
  const yourTurn = game.turn === you;
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    await act(action, body);
    setSending(false);
  };

  let status;
  if (game.handOver) {
    status = game.seats
      .map((seat, i) => seat.won > 0 && `${nameOf(i)} ${i === you ? 'win' : 'wins'} ${seat.won}${seat.handName ? ` (${seat.handName.toLowerCase()})` : ''}.`)
      .filter(Boolean)
      .join(' ');
  } else if (yourTurn) {
    status = game.toCall > 0 ? `Your turn. It's ${game.toCall} to call.` : 'Your turn. You can check or bet.';
  } else {
    status = `${me.dealtIn ? '' : "You're out of chips. "}Waiting for ${nameOf(game.turn)}…`;
  }

  const won = winners.includes(you);
  let resultTitle = "You're out of chips.";
  if (won) resultTitle = 'You won all the chips!';
  else if (winners.length) resultTitle = `${nameOf(winners[0])} won all the chips.`;

  let outcome = null;
  if (over && won) outcome = 'win';
  else if (over) outcome = 'lose';

  let controls = null;
  if (game.handOver && !over) {
    controls = <div className="buttons"><button className="button" disabled={sending} onClick={() => send('next', { afterHand: game.handNumber })}>Deal next hand</button></div>;
  } else if (yourTurn) {
    // A new key resets the raise amount whenever there's a new decision
    controls = <Actions key={`${game.handNumber}-${game.board.length}-${game.currentBet}`} game={game} send={send} sending={sending} />;
  }

  return (
    <Cabinet
      game="poker"
      title="Poker"
      outcome={outcome}
      options={<button className="button quiet" onClick={leave}>Leave game</button>}
      controls={controls}
      rules={<><HandLog log={game.log} nameOf={nameOf} /><Rules /></>}
    >
      <p className="hud"><span>Hand {game.handNumber}</span><span>Blinds {game.bigBlind / 2}/{game.bigBlind}</span><span>Pot: {game.pot}</span></p>

      <div className="seats">
        {game.seats.map((seat, i) => i !== you && (
          <section key={i} className={`seat poker-seat ${game.turn === i ? 'turn' : ''} ${seat.folded ? 'folded' : ''}`} aria-label={nameOf(i)}>
            <strong className="seat-name">{nameOf(i)}</strong>
            <div className="hand small-cards">
              {seat.dealtIn
                ? [0, 1].map((c) => <PlayingCard key={c} card={seat.cards?.[c] ?? null} className={seat.won > 0 ? 'winner' : ''} />)
                : <div className="slot" />}
            </div>
            <SeatInfo seat={seat} isButton={game.button === i} handOver={game.handOver} />
            {players[i].away && <span className="muted">Away: computer is playing</span>}
          </section>
        ))}
      </div>

      <div className="hand board" aria-label="Cards on the table">
        {[0, 1, 2, 3, 4].map((i) => (game.board[i] ? <PlayingCard key={i} card={game.board[i]} /> : <div key={i} className="slot" />))}
      </div>
      <p className="status" role="status">{error || status}</p>

      {over && <RoomResult room={room} title={resultTitle} won={won} act={act} />}

      {me.dealtIn && (
        <section className={`poker-seat ${me.folded ? 'folded' : ''}`} aria-label="Your hand">
          <div className="hand mine">
            {me.cards.map((card, i) => <PlayingCard key={i} card={card} className={me.won > 0 ? 'winner' : ''} />)}
          </div>
          {game.yourHand && !me.folded && <p className="hand-name">{game.yourHand}</p>}
          <div className="your-info"><SeatInfo seat={me} isButton={game.button === you} handOver={game.handOver} isYou /></div>
        </section>
      )}

    </Cabinet>
  );
};

const HandLog = ({ log, nameOf }) => log.length > 0 && (
  <details className="rules" open>
    <summary>This hand</summary>
    <ol className="log">
      {log.map((entry, i) => (
        <li key={i}>{entry.seat === null ? <strong>{entry.text}</strong> : `${nameOf(entry.seat)}: ${entry.text.toLowerCase()}`}</li>
      ))}
    </ol>
  </details>
);

const SeatInfo = ({ seat, isButton, handOver, isYou = false }) => (
  <>
    <span>{seat.chips} chips{isButton && <abbr className="dealer-button" title="Dealer button">D</abbr>}</span>
    <span className="muted">
      {handOver && !isYou ? seat.handName ?? seat.lastAction : seat.lastAction}
      {!handOver && seat.bet > 0 && ` (${seat.bet} in)`}
      {'\u00A0'}
    </span>
  </>
);

const Actions = ({ game, send, sending }) => {
  const { toCall, canRaise, minRaise, maxRaise, currentBet, pot } = game;
  const [raiseTo, setRaiseTo] = useState(minRaise);
  // Round to tens, but always allow the exact minimum and going all in
  const choose = (amount) => setRaiseTo(amount >= maxRaise ? maxRaise : Math.max(minRaise, Math.round(amount / 10) * 10));
  const potRaise = (share) => currentBet + (pot + toCall) * share;
  const move = (action, amount = 0) => send('act', { action, raiseTo: amount });

  let raiseLabel = `${currentBet === 0 ? 'Bet' : 'Raise to'} ${raiseTo}`;
  if (raiseTo === maxRaise) raiseLabel = `All in (${raiseTo})`;

  return (
    <div className="actions">
      <div className="buttons">
        {toCall > 0 && <button className="button quiet" disabled={sending} onClick={() => move('Fold')}>Fold</button>}
        <button className="button" disabled={sending} onClick={() => move('Call')}>{toCall > 0 ? `Call ${toCall}` : 'Check'}</button>
        {canRaise && <button className="button" disabled={sending} onClick={() => move('Raise', raiseTo)}>{raiseLabel}</button>}
      </div>
      {canRaise && minRaise < maxRaise && (
        <div className="buttons">
          <input type="range" aria-label="Raise amount" min={minRaise} max={maxRaise} value={raiseTo} onChange={(e) => choose(Number(e.target.value))} />
          <button className="button quiet" onClick={() => choose(potRaise(0.5))}>½ pot</button>
          <button className="button quiet" onClick={() => choose(potRaise(1))}>Pot</button>
          <button className="button quiet" onClick={() => choose(maxRaise)}>All in</button>
        </div>
      )}
    </div>
  );
};

const Rules = () => (
  <details className="rules">
    <summary>How to play</summary>
    <ul>
      <li>Texas Hold&apos;em: make the best five-card hand from your two cards and the five on the table. Win everyone&apos;s chips to win the game.</li>
      <li>There is a round of betting before the flop (three cards), and after the flop, the turn and the river (one card each).</li>
      <li>Check or call to stay in, raise to make it cost more, or fold to give up the hand. If everyone else folds, you win the pot.</li>
      <li>Two players must post blinds each hand. They double every six hands.</li>
      <li>
        Hands from best to worst: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card.
      </li>
    </ul>
  </details>
);

export default PokerGame;

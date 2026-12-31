import { useState } from 'react';
import { useGame } from '../../hooks/useGame';
import Cabinet from '../shared/Cabinet';
import PlayingCard from './PlayingCard';
import { Earned } from '../../pages/RecordPage';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const BETS = [10, 20, 50, 100];
const RESULTS = {
  blackjack: (bet) => `Blackjack! +${bet * 1.5}`,
  win: (bet) => `Win +${bet}`,
  push: () => 'Push: bet returned',
  lose: (bet) => `Lose -${bet}`,
  bust: (bet) => `Bust -${bet}`,
};

// Chips to choose a bet with, also used by video poker
export const BetPicker = ({ chips, chosen, onChoose, onDeal, label = 'Deal' }) => {
  const bet = chosen <= chips ? chosen : BETS.findLast((amount) => amount <= chips);
  return (
    <div className="buttons">
      <div className="bets" role="group" aria-label="Bet">
        {BETS.map((amount) => (
          <button key={amount} className="chip" aria-pressed={amount === bet} disabled={amount > chips} onClick={() => onChoose(amount)}>
            {amount}
          </button>
        ))}
      </div>
      <button className="button" onClick={() => onDeal(bet)}>{label}</button>
    </div>
  );
};

const Moves = ({ game, act }) => (
  <div className="buttons">
    <button className="button" onClick={() => act('hit')}>Hit</button>
    <button className="button" onClick={() => act('stand')}>Stand</button>
    <button className="button quiet" disabled={!game.canDouble} onClick={() => act('double')}>Double</button>
    <button className="button quiet" disabled={!game.canSplit} onClick={() => act('split')}>Split</button>
  </div>
);

const Dealer = ({ dealer, dealerTotal }) => (
  <section aria-label="Dealer">
    <h2>Dealer{dealerTotal !== null && ` (${dealerTotal})`}</h2>
    <div className="hand blackjack-hand">
      {dealer.length ? dealer.map((card, i) => <PlayingCard key={i} card={card} />) : <div className="slot" />}
    </div>
  </section>
);

const isWin = ({ result }) => ['win', 'blackjack'].includes(result);

const YourHands = ({ hands, activeHand }) => (
  <div className="blackjack-hands">
    {hands.length === 0 && <div className="hand"><div className="slot" /></div>}
    {hands.map((hand, i) => (
      <section key={i} className={`blackjack-player ${hands.length > 1 && activeHand === i ? 'turn' : ''}`} aria-label={hands.length > 1 ? `Hand ${i + 1}` : 'Your hand'}>
        <div className="hand blackjack-hand">
          {hand.cards.map((card, c) => <PlayingCard key={c} card={card} className={isWin(hand) ? 'winner' : ''} />)}
        </div>
        <p><strong>{hand.total}</strong> <span className="muted">Bet {hand.bet}</span></p>
        {hand.result && <p className="hand-name">{RESULTS[hand.result](hand.bet)}</p>}
      </section>
    ))}
  </div>
);

const playingText = (hands, activeHand) => (hands.length > 1 ? `Playing hand ${activeHand + 1} of ${hands.length}.` : 'Hit or stand?');
const dealerText = (total) => (total > 21 ? 'The dealer busts.' : `The dealer has ${total}.`);

const SoloBlackjack = ({ leave }) => {
  const { game, error, newGame, act } = useGame('blackjack');
  const [chosenBet, setChosenBet] = useState(50);

  if (!game) return <Cabinet game="blackjack" title="Blackjack"><p className="status" role="status">{error || 'Dealing…'}</p></Cabinet>;

  const { chips, target, dealer, dealerTotal, hands, activeHand, won, lost } = game;
  const playing = activeHand !== null;

  let status = 'Choose your bet.';
  if (playing) status = playingText(hands, activeHand);
  else if (hands.length > 0) status = dealerText(dealerTotal);

  let outcome = null;
  if (won) outcome = 'win';
  else if (lost) outcome = 'lose';

  let controls = null;
  if (playing) {
    controls = <Moves game={game} act={act} />;
  } else if (!won && !lost) {
    controls = <BetPicker chips={chips} chosen={chosenBet} onChoose={setChosenBet} onDeal={(bet) => act('deal', { bet })} />;
  }
  return (
    <Cabinet
      game="blackjack"
      title="Blackjack"
      outcome={outcome}
      options={<><button className="button quiet" onClick={newGame}>New game</button><button className="button quiet" onClick={leave}>Leave</button></>}
      controls={controls}
      facts={{ target }}
    >
      <p className="hud"><span>Chips: {chips}</span><span>Goal: {target}</span></p>

      <Dealer dealer={dealer} dealerTotal={dealerTotal} />

      <p className="status" role="status">{error || status}</p>

      <YourHands hands={hands} activeHand={activeHand} />

      {(won || lost) && (
        <div className="panel result" role="alert">
          <h2>{won ? 'You beat the house!' : 'You\u2019re out of chips.'}</h2>
          <Earned won={won} />
          <button className="button" onClick={newGame}>Play again</button>
        </div>
      )}
    </Cabinet>
  );
};

// Everyone bets and plays at the same time
const BlackjackTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const { round, rounds, betting, dealer, dealerTotal, seats } = game;
  const [chosenBet, setChosenBet] = useState(50);
  const [sending, setSending] = useState(false);
  const me = seats[you];
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);
  const isDeciding = ({ playing, bet, activeHand }) => (betting ? playing && bet === 0 : activeHand !== null);
  const deciding = !over && isDeciding(me);
  const isAwaited = (i) => !over && !players[i].computer && isDeciding(seats[i]); // Computers only wait for people

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    await act(action, body);
    setSending(false);
  };

  const { outcome, title } = outcomeOf(room, nameOf);
  let status = `${betting && me.bet ? `You bet ${me.bet}. ` : ''}${waitingFor(players, isAwaited)}`;
  if (deciding && !betting) status = playingText(me.hands, me.activeHand);
  else if (deciding) status = `${dealerTotal === null ? '' : `${dealerText(dealerTotal)} `}Place your bet.`;
  else if (!me.playing) status = `You're out of chips. ${status}`;

  let controls = null;
  if (deciding) {
    controls = betting
      ? <BetPicker chips={me.chips} chosen={chosenBet} onChoose={setChosenBet} onDeal={(bet) => send('bet', { bet })} label="Bet" />
      : <Moves game={game} act={send} />;
  }

  return (
    <Cabinet
      game="blackjack"
      title="Blackjack"
      outcome={outcome}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={controls}
      facts={{ rounds }}
    >
      <p className="hud"><span>Round {round} of {rounds}</span><span>Chips: {me.chips}</span></p>

      <div className="seats">
        {seats.map((seat, i) => i !== you && (
          <section key={i} className={`seat poker-seat ${isAwaited(i) ? 'turn' : ''}`} aria-label={nameOf(i)}>
            <strong className="seat-name">{nameOf(i)}</strong>
            {seat.hands.map((hand, h) => (
              <div key={h} className="other-hand">
                <div className="hand small-cards">
                  {hand.cards.map((card, c) => <PlayingCard key={c} card={card} className={isWin(hand) ? 'winner' : ''} />)}
                </div>
                <span>{hand.result === 'push' && 'Push'}{hand.result !== 'push' && (hand.result ? RESULTS[hand.result](hand.bet) : `${hand.total}, bet ${hand.bet}`)}</span>
              </div>
            ))}
            <span className="muted">{seat.playing ? `${seat.chips} chips` : 'Out of chips'}</span>
            {!over && betting && seat.bet > 0 && <span className="count">Bet {seat.bet}</span>}
            {players[i].away && <span className="muted">Away: computer is playing</span>}
          </section>
        ))}
      </div>

      <Dealer dealer={dealer} dealerTotal={dealerTotal} />
      <p className="status" role="status">{error || (!over && status)}</p>
      {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
      {(me.playing || me.hands.length > 0) && <YourHands hands={me.hands} activeHand={me.activeHand} />}
    </Cabinet>
  );
};

// Also used by video poker
export const waitingFor = (players, isAwaited) => {
  const names = players.filter((_, i) => isAwaited(i)).map(({ name }) => name);
  return names.length ? `Waiting for ${names.join(', ')}…` : '';
};

const BlackjackGame = () => (
  <RoomGame name="blackjack" title="Blackjack" api="blackjacktable" Table={BlackjackTable} Solo={SoloBlackjack} soloText="You against the dealer: turn 500 chips into 1,000." />
);

export default BlackjackGame;

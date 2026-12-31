import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../useGame';
import { useUser } from '../UserContext';
import PlayingCard from './PlayingCard';

const BETS = [10, 20, 50, 100];
const RESULTS = {
  blackjack: (bet) => `Blackjack! +${bet * 1.5}`,
  win: (bet) => `Win +${bet}`,
  push: () => 'Push: bet returned',
  lose: (bet) => `Lose -${bet}`,
  bust: (bet) => `Bust -${bet}`,
};

const BlackjackGame = () => {
  const { game, error, newGame, act } = useGame('blackjack');
  const { username } = useUser();
  const [chosenBet, setChosenBet] = useState(50);

  if (!game) return <p className="status" role="status">{error || 'Dealing...'}</p>;

  const { chips, target, dealer, dealerTotal, hands, activeHand, won, lost } = game;
  const playing = activeHand !== null;
  const bet = chosenBet <= chips ? chosenBet : BETS.findLast((amount) => amount <= chips);

  let status = 'Choose your bet.';
  if (playing) status = hands.length > 1 ? `Playing hand ${activeHand + 1} of ${hands.length}.` : 'Hit or stand?';
  else if (hands.length > 0) status = dealerTotal > 21 ? 'The dealer busts.' : `The dealer has ${dealerTotal}.`;

  return (
    <div className="table-game">
      <div className="toolbar">
        <h1>Blackjack</h1>
        <button className="button quiet" onClick={newGame}>New game</button>
      </div>
      <p className="pot">Chips <strong>{chips}</strong></p>
      <p className="muted">Reach {target} to win</p>

      <section aria-label="Dealer">
        <h3>Dealer{dealerTotal !== null && ` (${dealerTotal})`}</h3>
        <div className="hand blackjack-hand">
          {dealer.length ? dealer.map((card, i) => <PlayingCard key={i} card={card} />) : <div className="slot" />}
        </div>
      </section>

      <p className="status" role="status">{error || status}</p>

      <div className="blackjack-hands">
        {hands.length === 0 && <div className="hand"><div className="slot" /></div>}
        {hands.map((hand, i) => (
          <section key={i} className={`blackjack-player ${hands.length > 1 && activeHand === i ? 'turn' : ''}`} aria-label={hands.length > 1 ? `Hand ${i + 1}` : 'Your hand'}>
            <div className="hand blackjack-hand">
              {hand.cards.map((card, c) => <PlayingCard key={c} card={card} className={['win', 'blackjack'].includes(hand.result) ? 'winner' : ''} />)}
            </div>
            <p><strong>{hand.total}</strong> <span className="muted">Bet {hand.bet}</span></p>
            {hand.result && <p className="hand-name">{RESULTS[hand.result](hand.bet)}</p>}
          </section>
        ))}
      </div>

      {playing && (
        <div className="buttons">
          <button className="button" onClick={() => act('hit')}>Hit</button>
          <button className="button" onClick={() => act('stand')}>Stand</button>
          <button className="button quiet" disabled={!game.canDouble} onClick={() => act('double')}>Double</button>
          <button className="button quiet" disabled={!game.canSplit} onClick={() => act('split')}>Split</button>
        </div>
      )}

      {!playing && !won && !lost && (
        <div className="buttons">
          {BETS.map((amount) => (
            <button key={amount} className={`button ${amount === bet ? '' : 'quiet'}`} aria-pressed={amount === bet} disabled={amount > chips} onClick={() => setChosenBet(amount)}>
              {amount}
            </button>
          ))}
          <button className="button deal" onClick={() => act('deal', { bet })}>Deal</button>
        </div>
      )}

      {(won || lost) && (
        <div className="panel result" role="alert">
          <h2>{won ? 'You beat the house!' : 'You\u2019re out of chips.'}</h2>
          {won && !username && <p><Link to="/login">Log in</Link> before your next win to get on the leaderboard.</p>}
          <button className="button" onClick={newGame}>Play again</button>
        </div>
      )}

      <details className="panel rules">
        <summary>How to play</summary>
        <ul>
          <li>Get closer to 21 than the dealer without going over. Face cards are worth 10, and aces 1 or 11.</li>
          <li>Hit to take a card, or stand to stop. The dealer draws to 16 and stands on 17.</li>
          <li>Double: double your bet and take exactly one more card.</li>
          <li>Split: turn two cards of equal value into two hands, each with its own bet. Split aces get one card each.</li>
          <li>An ace with a 10-value card is blackjack and pays 3 to 2.</li>
          <li>You start with 500 chips. Reach {target} to win the game.</li>
        </ul>
      </details>
    </div>
  );
};

export default BlackjackGame;

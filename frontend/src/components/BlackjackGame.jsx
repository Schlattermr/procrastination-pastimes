import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../useGame';
import { useUser } from '../UserContext';
import Cabinet from './Cabinet';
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

  if (!game) return <Cabinet game="blackjack" title="Blackjack"><p className="status" role="status">{error || 'Dealing…'}</p></Cabinet>;

  const { chips, target, dealer, dealerTotal, hands, activeHand, won, lost } = game;
  const playing = activeHand !== null;
  const bet = chosenBet <= chips ? chosenBet : BETS.findLast((amount) => amount <= chips);

  let status = 'Choose your bet.';
  if (playing) status = hands.length > 1 ? `Playing hand ${activeHand + 1} of ${hands.length}.` : 'Hit or stand?';
  else if (hands.length > 0) status = dealerTotal > 21 ? 'The dealer busts.' : `The dealer has ${dealerTotal}.`;

  let outcome = null;
  if (won) outcome = 'win';
  else if (lost) outcome = 'lose';

  let controls = null;
  if (playing) {
    controls = (
      <div className="buttons">
        <button className="button" onClick={() => act('hit')}>Hit</button>
        <button className="button" onClick={() => act('stand')}>Stand</button>
        <button className="button quiet" disabled={!game.canDouble} onClick={() => act('double')}>Double</button>
        <button className="button quiet" disabled={!game.canSplit} onClick={() => act('split')}>Split</button>
      </div>
    );
  } else if (!won && !lost) {
    controls = (
      <div className="buttons">
        <div className="bets" role="group" aria-label="Bet">
          {BETS.map((amount) => (
            <button key={amount} className="chip" aria-pressed={amount === bet} disabled={amount > chips} onClick={() => setChosenBet(amount)}>
              {amount}
            </button>
          ))}
        </div>
        <button className="button" onClick={() => act('deal', { bet })}>Deal</button>
      </div>
    );
  }
  return (
    <Cabinet
      game="blackjack"
      title="Blackjack"
      outcome={outcome}
      options={<button className="button quiet" onClick={newGame}>New game</button>}
      controls={controls}
      rules={<Rules target={target} />}
    >
      <p className="hud"><span>Chips: {chips}</span><span>Goal: {target}</span></p>

      <section aria-label="Dealer">
        <h2>Dealer{dealerTotal !== null && ` (${dealerTotal})`}</h2>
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

      {(won || lost) && (
        <div className="panel result" role="alert">
          <h2>{won ? 'You beat the house!' : 'You\u2019re out of chips.'}</h2>
          {won && !username && <p><Link to="/login">Log in</Link> before your next win to get on the leaderboard.</p>}
          <button className="button" onClick={newGame}>Play again</button>
        </div>
      )}
    </Cabinet>
  );
};

const Rules = ({ target }) => (
  <details className="rules">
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
);

export default BlackjackGame;

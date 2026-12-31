import { useState } from 'react';
import { useGame } from '../useGame';
import { BetPicker } from './BlackjackGame';
import Cabinet from './Cabinet';
import PlayingCard from './PlayingCard';
import { Earned } from './Progress';

const VideoPokerGame = () => {
  const { game, error, newGame, act } = useGame('videopoker');
  const [chosenBet, setChosenBet] = useState(50);
  const [held, setHeld] = useState([]);

  if (!game) return <Cabinet game="videopoker" title="Video Poker"><p className="status" role="status">{error || 'Dealing…'}</p></Cabinet>;

  const { chips, target, bet, hand, holding, handName, paid, prizes, won, lost } = game;
  const outcome = won ? 'win' : lost ? 'lose' : null;
  const toggle = (i) => setHeld(held.includes(i) ? held.filter((other) => other !== i) : [...held, i]);
  const draw = async () => {
    await act('draw', { held });
    setHeld([]);
  };

  let status = 'Choose your bet.';
  if (holding) status = 'Tap the cards you want to hold, then draw.';
  else if (hand.length > 0) status = paid ? `${handName}! You win ${paid}.` : 'No prize this time.';

  return (
    <Cabinet
      game="videopoker"
      title="Video Poker"
      outcome={outcome}
      options={<button className="button quiet" onClick={newGame}>New game</button>}
      controls={!outcome && (holding
        ? <div className="buttons"><button className="button" onClick={draw}>{held.length === 5 ? 'Keep all' : `Draw ${5 - held.length}`}</button></div>
        : <BetPicker chips={chips} chosen={chosenBet} onChoose={setChosenBet} onDeal={(amount) => act('deal', { bet: amount })} />)}
      facts={{ target }}
    >
      <p className="hud"><span>Chips: {chips}</span><span>Goal: {target}</span></p>
      <ol className="prizes" aria-label="Prizes, times your bet">
        {prizes.map(({ name, pays }) => (
          <li key={name} className={name === handName ? 'hit' : ''}><span>{name}</span><span>{pays}</span></li>
        ))}
      </ol>
      <p className="status" role="status">{error || status}</p>
      <div className="hand draw-hand">
        {hand.length === 0 && [0, 1, 2, 3, 4].map((i) => <div key={i} className="slot" />)}
        {hand.map((card, i) => (
          <div key={i} className="held-card">
            {holding
              ? <PlayingCard card={card} className={held.includes(i) ? 'selected' : ''} onClick={() => toggle(i)} aria-pressed={held.includes(i)} />
              : <PlayingCard card={card} className={paid ? 'winner' : ''} />}
            <span className="hold">{held.includes(i) && 'Hold'}</span>
          </div>
        ))}
      </div>
      {hand.length > 0 && <p className="muted">Bet {bet}</p>}
      {outcome && (
        <div className="panel result" role="alert">
          <h2>{won ? 'You beat the machine!' : 'You\u2019re out of chips.'}</h2>
          <Earned won={won} />
          <button className="button" onClick={newGame}>Play again</button>
        </div>
      )}
    </Cabinet>
  );
};

export default VideoPokerGame;

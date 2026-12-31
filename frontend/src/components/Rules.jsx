import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useArcade } from '../Arcade';

// What each game's rules card says. "facts" holds what only a game in progress knows.
const RULES = {
  solitaire: () => (
    <>
      <h3>Goal</h3>
      <p>Move all 52 cards to the four foundations at the top, one for each suit, from ace up to king.</p>
      <h3>Moving cards</h3>
      <ul>
        <li>In the columns, cards go down by one in alternating colors, such as a red 6 on a black 7. You can move a run of cards together.</li>
        <li>Only a king, or a run that starts with one, can go in an empty column.</li>
        <li>Uncovering a face-down card turns it over.</li>
        <li>Draw turns over one card from the stock. When it runs out, turn the discard pile over and go through it again, as often as you like.</li>
      </ul>
      <h3>Controls</h3>
      <ul>
        <li>Drag a card, or click it and then click where it goes. Double-click sends it to its foundation.</li>
        <li>Undo takes back a move. It still counts as one.</li>
        <li>Finish appears once every card is face up and the stock is used. It plays the rest for you.</li>
      </ul>
    </>
  ),
  standoff: ({ players, cardsInPlay }) => (
    <>
      <h3>Goal</h3>
      <p>
        Capture the most cards. The game ends early once nobody can catch the leader
        {players === 2 && `, which here means ${cardsInPlay / 2 + 1} cards`}.
      </p>
      <h3>Each round</h3>
      <ul>
        <li>The leader plays first, face up. The others take turns answering. The highest card takes them all.</li>
        <li>Whoever wins the round leads the next one, so winning costs you the advantage.</li>
      </ul>
      <h3>Special cards</h3>
      <ul>
        <li>Aces are the lowest card, unless someone plays a joker in the same round. Then an ace beats everything.</li>
        <li>A tie for highest means war: everyone adds up to two face-down cards, and the next round takes the whole pot.</li>
      </ul>
    </>
  ),
  blackjack: ({ target = 1000 }) => (
    <>
      <h3>Goal</h3>
      <p>You start with 500 chips. Reach {target.toLocaleString('en-US')} to win the game.</p>
      <h3>Each hand</h3>
      <ul>
        <li>Get closer to 21 than the dealer without going over. Face cards are worth 10, and aces 1 or 11.</li>
        <li>An ace with a 10-value card is blackjack and pays 3 to 2.</li>
        <li>The dealer draws to 16 and stands on 17.</li>
      </ul>
      <h3>Your moves</h3>
      <ul>
        <li><strong>Hit</strong> takes a card. <strong>Stand</strong> stops.</li>
        <li><strong>Double</strong> doubles your bet, and you take exactly one more card.</li>
        <li><strong>Split</strong> turns two cards of equal value into two hands, each with its own bet. Split aces get one card each.</li>
      </ul>
    </>
  ),
  poker: () => (
    <>
      <h3>Goal</h3>
      <p>This is Texas Hold&apos;em. Make the best five-card hand from your two cards and the five on the table. Win everyone&apos;s chips to win the game.</p>
      <h3>Each hand</h3>
      <ul>
        <li>Two players must post blinds. They double every six hands.</li>
        <li>There is a round of betting before the flop (three cards), and after the flop, the turn and the river (one card each).</li>
        <li>Check or call to stay in, raise to make it cost more, or fold to give up the hand. If everyone else folds, you win the pot.</li>
      </ul>
      <h3>Hands, best first</h3>
      <ol className="hand-ranks">
        <li><strong>Straight flush</strong> five in a row, same suit</li>
        <li><strong>Four of a kind</strong></li>
        <li><strong>Full house</strong> three of a kind and a pair</li>
        <li><strong>Flush</strong> five of the same suit</li>
        <li><strong>Straight</strong> five in a row</li>
        <li><strong>Three of a kind</strong></li>
        <li><strong>Two pair</strong></li>
        <li><strong>Pair</strong></li>
        <li><strong>High card</strong></li>
      </ol>
    </>
  ),
};

// A button that deals out the game's rules card. The 3D room stops drawing while it's being read.
const Rules = ({ game, title, facts = {} }) => {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const { room } = useArcade();

  useEffect(() => {
    if (!open) return undefined;
    dialogRef.current.showModal();
    room?.rest(true);
    return () => room?.rest(false);
  }, [open, room]);

  const Text = RULES[game];
  const close = () => dialogRef.current.close();

  return (
    <>
      <button className="button quiet" aria-haspopup="dialog" onClick={() => setOpen(true)}>Rules</button>
      {open && createPortal(
        <dialog
          ref={dialogRef}
          className={`rules-card ${game}`}
          aria-labelledby="rules-title"
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && close()} // The backdrop
        >
          <div className="rules-turn" onAnimationEnd={(e) => e.currentTarget.classList.add('landed')}>
            <div className="rules-front">
              <header>
                <h2 id="rules-title">{title} rules</h2>
                <button className="button quiet" onClick={close}>Close</button>
              </header>
              <div className="rules-text" tabIndex={0} role="group" aria-label="Rules"><Text {...facts} /></div>
            </div>
            <div className="rules-back" aria-hidden="true" />
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
};

export default Rules;

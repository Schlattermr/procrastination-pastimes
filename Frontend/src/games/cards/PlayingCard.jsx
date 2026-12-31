import PixelArt from '../../components/PixelArt';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'];
const NAMES = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' };
const FACES = { 11: 'jack', 12: 'queen', 13: 'king' };

export const cardName = (card) =>
  card.number === 14 ? 'Joker' : `${NAMES[card.number] ?? card.number} of ${SUITS[card.suit]}`;

const colorOf = (card) => {
  if (card.number === 14) return 'joker';
  return card.suit === 1 || card.suit === 2 ? 'red' : '';
};

// A card you can pick up leans towards the pointer
const tilt = (e) => {
  if (e.pointerType !== 'mouse') return;
  const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--tilt-y', `${((e.clientX - left) / width - 0.5) * 26}deg`);
  e.currentTarget.style.setProperty('--tilt-x', `${((e.clientY - top) / height - 0.5) * -18}deg`);
};
const straighten = (e) => {
  e.currentTarget.style.removeProperty('--tilt-x');
  e.currentTarget.style.removeProperty('--tilt-y');
};

// Shows a card, or its back when card is null. With onClick it can also be used from the keyboard.
// data-card lets useCardFlow follow a card from one place to another.
const PlayingCard = ({ card, className = '', onClick, label, ...props }) => {
  const joker = card?.number === 14;
  const interactive = onClick && {
    role: 'button',
    tabIndex: 0,
    onClick,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick(e);
      }
    },
  };

  return (
    <div
      className={`card ${card ? colorOf(card) : 'back'} ${className}`}
      aria-label={label ?? (card ? cardName(card) : 'Face-down card')}
      role="img"
      {...interactive && { onPointerMove: tilt, onPointerLeave: straighten }}
      data-card={card ? `${card.number}-${card.suit}` : undefined}
      {...interactive}
      {...props}
    >
      {card && (
        <>
          {!joker && (
            <span className="card-corner">
              <span className={card.number === 10 ? 'ten' : ''}>{RANKS[card.number - 1]}</span>
              <PixelArt name={SUITS[card.suit]} />
            </span>
          )}
          <span className="card-center"><PixelArt name={joker ? 'joker' : FACES[card.number] ?? SUITS[card.suit]} /></span>
        </>
      )}
    </div>
  );
};

export default PlayingCard;

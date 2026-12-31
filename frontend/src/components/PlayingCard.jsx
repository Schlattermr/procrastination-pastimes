const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
// U+FE0E asks for plain symbols instead of emoji
const SUITS = [
  { symbol: '♣\uFE0E', name: 'clubs' },
  { symbol: '♦\uFE0E', name: 'diamonds', red: true },
  { symbol: '♥\uFE0E', name: 'hearts', red: true },
  { symbol: '♠\uFE0E', name: 'spades' },
];
const NAMES = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' };

export const cardName = (card) =>
  card.number === 14 ? 'Joker' : `${NAMES[card.number] ?? card.number} of ${SUITS[card.suit].name}`;

// Shows a card, or its back when card is null. With onClick it can also be used from the keyboard.
const PlayingCard = ({ card, className = '', onClick, label, ...props }) => {
  const joker = card?.number === 14;
  const suit = card && !joker ? SUITS[card.suit] : null;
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
      className={`card ${card ? (suit?.red ? 'red' : joker ? 'joker' : '') : 'back'} ${className}`}
      aria-label={label ?? (card ? cardName(card) : 'Face-down card')}
      role="img"
      {...interactive}
      {...props}
    >
      {card && (
        <>
          <span className="card-corner">{joker ? '★' : <>{RANKS[card.number - 1]}<br />{suit.symbol}</>}</span>
          <span className="card-center">{joker ? 'JOKER' : suit.symbol}</span>
        </>
      )}
    </div>
  );
};

export default PlayingCard;

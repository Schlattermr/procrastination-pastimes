import PixelArt from '../../components/PixelArt';

// Every color has its own sign, so they can be told apart without seeing the colors
export const COLORS = { Green: 'clubs', Yellow: 'diamonds', Red: 'hearts', Blue: 'spades' };
const NUMBERS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const FACES = {
  Skip: { name: 'skip', sprite: 'skip' },
  SkipEveryone: { name: 'skip everyone', sprite: 'again' },
  Reverse: { name: 'reverse', sprite: 'reverse' },
  DiscardAll: { name: 'discard all', sprite: 'stack' },
  DrawTwo: { name: 'draw 2', text: '+2' },
  DrawFour: { name: 'draw 4', text: '+4' },
  WildReverseDrawFour: { name: 'wild reverse draw 4', text: '+4', corner: 'reverse' },
  WildDrawSix: { name: 'wild draw 6', text: '+6' },
  WildReverseDrawEight: { name: 'wild reverse draw 8', text: '+8', corner: 'reverse' },
  WildDrawTen: { name: 'wild draw 10', text: '+10' },
  WildRoulette: { name: 'wild color roulette', sprite: 'wheel' },
  WildDiscardAll: { name: 'wild discard all', sprite: 'stack' },
  WildSuddenDeath: { name: 'sudden death', sprite: 'skull' },
};
const lookOf = (face) => FACES[face] ?? { name: String(NUMBERS.indexOf(face)), text: String(NUMBERS.indexOf(face)), number: true };

export const houseName = ({ face, color }) => (color ? `${color.toLowerCase()} ${lookOf(face).name}` : lookOf(face).name);

// count: how many of this card there are. With onClick it's a button.
const HouseCard = ({ card, count = 1, className = '', onClick, ...props }) => {
  const { text, sprite, corner, number } = lookOf(card.face);
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`house-card ${card.color?.toLowerCase() ?? 'wild'} ${className} ${onClick ? 'tap' : ''}`}
      aria-label={`${houseName(card)}${count > 1 ? `, ${count} of them` : ''}`}
      {...(onClick ? { type: 'button', onClick } : { role: 'img' })}
      {...props}
    >
      <span className="house-corner">
        {card.color ? <PixelArt name={COLORS[card.color]} /> : <i className="house-wild" />}
        {corner && <PixelArt name={corner} />}
      </span>
      <span className={`house-face ${text?.length > 2 ? 'long' : ''} ${number ? 'number' : ''} ${text === '10' ? 'wide' : ''}`}>{sprite ? <PixelArt name={sprite} /> : text}</span>
      {count > 1 && <span className="house-count">×{count}</span>}
    </Tag>
  );
};

export default HouseCard;

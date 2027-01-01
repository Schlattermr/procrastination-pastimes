import PixelArt from '../../components/PixelArt';

// Every color has its own sign, so they can be told apart without seeing the colors
export const COLORS = { Teal: 'clubs', Orange: 'diamonds', Pink: 'hearts', Purple: 'spades' };
const NUMBERS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const FACES = {
  TimeOut: { name: 'time-out', sprite: 'hourglass' },
  Encore: { name: 'encore', sprite: 'again' },
  UTurn: { name: 'U-turn', sprite: 'uturn' },
  CleanSweep: { name: 'clean sweep', sprite: 'broom' },
  DrawThree: { name: '+3', text: '+3' },
  DrawFive: { name: '+5', text: '+5' },
  BoomerangFive: { name: 'boomerang +5', text: '+5', corner: 'uturn' },
  WildDrawSeven: { name: 'wild +7', text: '+7' },
  BoomerangNine: { name: 'boomerang +9', text: '+9', corner: 'uturn' },
  WildDrawEleven: { name: 'wild +11', text: '+11' },
  ColorHunt: { name: 'color hunt', sprite: 'magnifier' },
  WildSweep: { name: 'wild sweep', sprite: 'broom' },
  PackedHouse: { name: 'packed house', sprite: 'house' },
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

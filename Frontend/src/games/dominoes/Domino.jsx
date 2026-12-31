// Where the pips of a number are, on a grid of three by three
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8], [0, 2, 3, 4, 5, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8]];

export const dominoName = ([a, b]) => `${a}-${b}`;
export const dominoText = ([a, b]) => `${a}\u2060-\u2060${b}`; // For sentences: never split over two lines

const Half = ({ number, x = 0, y = 0 }) => (
  <g className={`pips-${number}`}>
    {PIPS[number].map((pip) => <circle key={pip} cx={x + 4.6 + (pip % 3) * 5.4} cy={y + 4.6 + Math.floor(pip / 3) * 5.4} r="2" />)}
  </g>
);

// A tile, standing up unless it's flat. With onClick it's a button.
const Domino = ({ tile, flat = false, className = '', label, onClick, ...props }) => {
  const Element = onClick ? 'button' : 'span';
  return (
    <Element
      className={`domino ${flat ? 'flat' : ''} ${onClick ? 'tap' : ''} ${className}`}
      aria-label={label ?? dominoName(tile)}
      {...(onClick ? { type: 'button', onClick } : { role: 'img' })}
      {...props}
    >
      <svg viewBox={flat ? '0 0 40 20' : '0 0 20 40'} aria-hidden="true">
        <Half number={tile[0]} />
        <Half number={tile[1]} x={flat ? 20 : 0} y={flat ? 0 : 20} />
        <path className="split" d={flat ? 'M20 3v14' : 'M3 20h14'} />
      </svg>
    </Element>
  );
};

export default Domino;

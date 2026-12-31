// Works out where the tiles of a line lie on the table. One unit is half a tile, and the middle of the center tile is 0, 0.
const STEPS = { east: [1, 0], south: [0, 1], west: [-1, 0], north: [0, -1] };

// Tiles go in one direction until they reach the limit, and then around the corner. Doubles lie crosswise and never on a corner.
const walk = (tiles, start, directions, hasReachedLimit) => {
  let [x, y] = start;
  let leg = 0;
  let count = 0; // Tiles in this direction
  return tiles.map(([near, far]) => {
    const isDouble = near === far;
    let [dx, dy] = STEPS[directions[leg % directions.length]];
    if (!isDouble && count > 0 && hasReachedLimit(leg, x * dx + y * dy)) {
      const [nx, ny] = STEPS[directions[++leg % directions.length]];
      x += (dx - nx) / 2;
      y += (dy - ny) / 2;
      [dx, dy] = [nx, ny];
      count = 0;
    }
    count++;
    const [length, width] = isDouble ? [1, 2] : [2, 1];
    const middle = [x + (dx * length) / 2, y + (dy * length) / 2];
    x += dx * length;
    y += dy * length;
    const [w, h] = dy === 0 ? [length, width] : [width, length];
    return { x: middle[0] - w / 2, y: middle[1] - h / 2, w, h, tile: dx + dy > 0 ? [near, far] : [far, near] };
  });
};

const flip = ([a, b]) => [b, a];

// fourWays is for All Fives. extra is a tile the player may add, whose places are returned as ghosts, by end.
export const layOut = ({ line, up = [], down = [], center }, { narrow = false, fourWays = false, extra = null, ends = [] } = {}) => {
  if (line.length === 0) return { tiles: [], ghosts: {}, width: 8, height: 4, left: -4, top: -2 };
  const isDouble = line[center][0] === line[center][1];
  const [half, tall] = isDouble ? [0.5, 1] : [1, 0.5];
  const wide = narrow ? 5 : 11;
  const high = narrow ? 4 : 2;
  // In four ways every arm turns once, like a pinwheel. Otherwise the line runs back and forth, one half going up and the other down.
  const limit = fourWays
    ? (first) => (leg, reached) => leg === 0 && reached >= first
    : () => (leg, reached) => leg % 2 === 1 || reached >= wide;
  const arms = {
    Right: { tiles: line.slice(center + 1), start: [half, 0], directions: fourWays ? ['east', 'south'] : ['east', 'south', 'west', 'south'], first: wide },
    Left: { tiles: line.slice(0, center).reverse().map(flip), start: [-half, 0], directions: fourWays ? ['west', 'north'] : ['west', 'north', 'east', 'north'], first: wide },
    Up: { tiles: up, start: [0, -tall], directions: ['north', 'east'], first: high },
    Down: { tiles: down, start: [0, tall], directions: ['south', 'west'], first: high },
  };

  const tiles = [{ x: -half, y: -tall, w: half * 2, h: tall * 2, tile: line[center], key: 'center' }];
  const ghosts = {};
  for (const [end, { tiles: arm, start, directions, first }] of Object.entries(arms)) {
    const last = arm.at(-1)?.[1] ?? line[center][end === 'Left' ? 0 : 1];
    const adding = extra && ends.includes(end);
    const all = adding ? [...arm, extra[0] === last ? extra : flip(extra)] : arm;
    const placed = walk(all, start, directions, limit(first)).map((one, i) => ({ ...one, key: `${end}${i}` }));
    if (adding) ghosts[end] = placed.pop();
    tiles.push(...placed);
  }

  const every = [...tiles, ...Object.values(ghosts)];
  const [left, top] = [Math.min(...every.map(({ x }) => x)), Math.min(...every.map(({ y }) => y))];
  return {
    tiles, ghosts, left, top,
    width: Math.max(...every.map(({ x, w }) => x + w)) - left,
    height: Math.max(...every.map(({ y, h }) => y + h)) - top,
  };
};

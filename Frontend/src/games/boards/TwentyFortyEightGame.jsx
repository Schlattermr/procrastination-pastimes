import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGame } from '../../hooks/useGame';
import { Earned } from '../../pages/RecordPage';
import Cabinet from '../shared/Cabinet';

const KEYS = { ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down', ArrowLeft: 'Left' };
const SWIPE = 24; // Pixels

const Tile = ({ value, cell, gone }) => (
  <div className={`number-tile ${gone ? 'gone' : ''}`} style={{ '--x': cell % 4, '--y': Math.floor(cell / 4) }}>
    <span key={value} className={`value-${Math.min(value, 4096)}`} style={{ '--digits': String(value).length }}>{value}</span>
  </div>
);

const TwentyFortyEightGame = () => {
  const { game, error, newGame, act } = useGame('twentyfortyeight');
  const [goingOn, setGoingOn] = useState(null); // The game that the player continued after winning
  const touch = useRef(null);
  const asking = game?.won && !game.stuck && goingOn !== game.id;
  const canMove = game && !game.stuck && !asking;

  const slide = (direction) => canMove && act('slide', { direction });
  const latest = useRef(slide);
  useLayoutEffect(() => { latest.current = slide; }); // Before the board is on screen, so no key press gets lost
  useEffect(() => {
    const onKey = (e) => {
      if (!KEYS[e.key] || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      e.preventDefault(); // Don't scroll the page
      latest.current(KEYS[e.key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!game) return <Cabinet game="twenty48" title="2048"><p className="status" role="status">{error || 'Starting…'}</p></Cabinet>;

  const { tiles, joined, score, won, stuck } = game;
  const onPointerMove = (e) => {
    if (!touch.current) return;
    const [x, y] = [e.clientX - touch.current.x, e.clientY - touch.current.y];
    if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE) return;
    touch.current = null; // One slide for each swipe
    slide(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'Right' : 'Left') : y > 0 ? 'Down' : 'Up');
  };
  // In a fixed order, or moving a tile in the page would restart its animation
  const all = [...tiles, ...joined.map((tile) => ({ ...tile, gone: true }))].sort((a, b) => a.id - b.id);

  return (
    <Cabinet
      game="twenty48"
      title="2048"
      outcome={won ? 'win' : stuck ? 'lose' : null}
      options={<button className="button quiet" onClick={newGame}>New game</button>}
      controls={canMove && (
        <div className="buttons arrows">
          {['Left', 'Up', 'Down', 'Right'].map((direction) => (
            <button key={direction} type="button" className="button quiet" aria-label={direction} onClick={() => slide(direction)}>
              <svg className={direction.toLowerCase()} viewBox="0 0 7 9" width="14" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M4 0h2v2h-2zM2 2h2v2h-2zM0 4h2v1h-2zM2 5h2v2h-2zM4 7h2v2h-2z" /></svg>
            </button>
          ))}
        </div>
      )}
    >
      <p className="hud"><span>Score: {score}</span><span>Best tile: {Math.max(...tiles.map(({ value }) => value))}</span></p>
      <p className="status" role="status">{error || (canMove && 'Swipe or use the arrow keys.')}</p>
      {(stuck || asking) && (
        <div className="panel result" role="alert">
          <h2>{!stuck ? 'You made 2048!' : won ? 'No more moves, but you made 2048!' : 'No more moves.'}</h2>
          <Earned won={won} />
          <div className="buttons">
            {asking && <button className="button gold" onClick={() => setGoingOn(game.id)}>Keep going</button>}
            <button className="button" onClick={newGame}>Play again</button>
          </div>
        </div>
      )}
      <div
        className="number-board"
        role="img"
        aria-label={[0, 1, 2, 3].map((row) => `Row ${row + 1}: ${[0, 1, 2, 3].map((column) => tiles.find(({ cell }) => cell === row * 4 + column)?.value ?? 'empty').join(', ')}`).join('. ')}
        onPointerDown={(e) => { touch.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; }}
        onPointerMove={onPointerMove}
        onPointerUp={() => { touch.current = null; }}
        onPointerCancel={() => { touch.current = null; }}
      >
        {Array.from({ length: 16 }, (_, i) => <i key={i} />)}
        {all.map(({ id, ...tile }) => <Tile key={`${game.id}-${id}`} {...tile} />)}
      </div>
    </Cabinet>
  );
};

export default TwentyFortyEightGame;

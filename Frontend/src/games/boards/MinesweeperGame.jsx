import { useState } from 'react';
import PixelArt from '../../components/PixelArt';
import { useGame } from '../../hooks/useGame';
import { Earned } from '../../pages/RecordPage';
import Cabinet from '../shared/Cabinet';

const LEVELS = ['easy', 'medium', 'hard'];
const LEVEL_KEY = 'minesweeper-level';
const LOOKS = { flag: 'flag', mine: 'mine', exploded: 'mine', mistake: 'flag' };
const WORDS = { closed: 'closed', flag: 'flag', mine: 'mine', exploded: 'the mine you hit', mistake: 'wrong flag' };

const MinesweeperGame = () => {
  const [level, setLevel] = useState(() => (LEVELS.includes(localStorage.getItem(LEVEL_KEY)) ? localStorage.getItem(LEVEL_KEY) : 'easy'));
  const choose = (next) => {
    localStorage.setItem(LEVEL_KEY, next);
    setLevel(next);
  };
  return <Field key={level} level={level} choose={choose} />;
};

const Field = ({ level, choose }) => {
  const { game, error, newGame, act } = useGame('minesweeper', level);
  const [flagging, setFlagging] = useState(false);
  const picker = (
    <select aria-label="Level" className="level" value={level} onChange={(e) => choose(e.target.value)}>
      {LEVELS.map((name) => <option key={name} value={name}>{name[0].toUpperCase() + name.slice(1)}</option>)}
    </select>
  );
  if (!game) return <Cabinet game="minesweeper" title="Minesweeper" options={picker}><p className="status" role="status">{error || 'Laying mines…'}</p></Cabinet>;

  const { cells, columns, minesLeft, won, lost } = game;
  const over = won || lost;
  const open = (cell) => {
    if (over || (cells[cell] === 'flag' && !flagging)) return;
    act(flagging && typeof cells[cell] !== 'number' ? 'flag' : 'open', { cell });
  };
  const flag = (e, cell) => {
    e.preventDefault();
    if (!over && typeof cells[cell] !== 'number') act('flag', { cell });
  };

  return (
    <Cabinet
      game="minesweeper"
      title="Minesweeper"
      outcome={won ? 'win' : lost ? 'lose' : null}
      options={<>{picker}<button className="button quiet" onClick={newGame}>New game</button></>}
      controls={!over && (
        <div className="buttons">
          <button type="button" className={`button ${flagging ? 'gold' : 'quiet'}`} aria-pressed={flagging} onClick={() => setFlagging(!flagging)}>Flag mode {flagging ? 'on' : 'off'}</button>
        </div>
      )}
    >
      <p className="hud"><span>Mines left: {minesLeft}</span></p>
      <p className="status" role="status">{error || (!over && (flagging ? 'Tap where you think a mine is.' : 'Open every cell without a mine.'))}</p>
      {over && (
        <div className="panel result" role="alert">
          <h2>{won ? 'You cleared the field!' : 'Boom! That was a mine.'}</h2>
          <Earned won={won} />
          <button className="button" onClick={newGame}>Play again</button>
        </div>
      )}
      <div className="minefield" style={{ '--columns': columns, '--rows': cells.length / columns }}>
        {cells.map((cell, i) => (
          <button
            key={i}
            type="button"
            className={`plot tap ${typeof cell === 'number' ? `open near-${cell}` : cell}`}
            aria-label={`Row ${Math.floor(i / columns) + 1}, column ${(i % columns) + 1}: ${WORDS[cell] ?? (cell || 'empty')}`}
            aria-disabled={over}
            onClick={() => open(i)}
            onContextMenu={(e) => flag(e, i)}
          >
            {LOOKS[cell] ? <PixelArt name={LOOKS[cell]} /> : typeof cell === 'number' && cell > 0 && cell}
          </button>
        ))}
      </div>
    </Cabinet>
  );
};

export default MinesweeperGame;

import { useState } from 'react';
import Cabinet from '../shared/Cabinet';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const COLUMNS = [0, 1, 2, 3, 4, 5, 6];
const ROWS = [0, 1, 2, 3, 4, 5];

const ConnectFourTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [sending, setSending] = useState(false);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next when a round is over
  const yourTurn = game.turn === you;
  const { outcome, title } = outcomeOf(room, nameOf);

  const drop = async (column) => {
    if (!yourTurn || sending || game.cells[column] !== null) return;
    setSending(true);
    await act('drop', { column });
    setSending(false);
  };
  const describe = (column) => {
    const discs = ROWS.map((row) => game.cells[row * 7 + column]).filter((seat) => seat !== null).reverse();
    return `Column ${column + 1}, ${discs.length ? `from the bottom: ${discs.map((seat) => (seat === you ? 'yours' : 'theirs')).join(', ')}` : 'empty'}`;
  };

  return (
    <Cabinet game="connectfour" title="Connect Four" outcome={over ? outcome : null} options={<button className="button quiet" onClick={leave}>Leave</button>}>
      <ul className="hud tally" aria-label="Players">
        {players.map((player, seat) => <li key={seat} className={game.turn === seat ? 'turn' : ''}><i className={`disc seat-${seat}`} />{nameOf(seat)}{player.away && ' (away)'}</li>)}
      </ul>
      <p className="status" role="status">{error || (!over && (yourTurn ? 'Your turn. Choose a column.' : `Waiting for ${nameOf(game.turn)}…`))}</p>
      {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
      <div className={`four-board ${yourTurn ? 'yours' : ''} mine-${you}`}>
        {COLUMNS.map((column) => (
          <button key={column} type="button" className="four-column tap" aria-label={describe(column)} aria-disabled={!yourTurn || game.cells[column] !== null} onClick={() => drop(column)}>
            {ROWS.map((row) => {
              const cell = row * 7 + column;
              const seat = game.cells[cell];
              return (
                <span key={row} className="hole">
                  {seat !== null && <i className={`disc seat-${seat} ${game.line.includes(cell) ? 'winner' : ''} ${cell === game.last ? 'last' : ''}`} style={{ '--row': row + 1 }} />}
                </span>
              );
            })}
          </button>
        ))}
      </div>
    </Cabinet>
  );
};

const ConnectFourGame = () => <RoomGame name="connectfour" title="Connect Four" Table={ConnectFourTable} />;
export default ConnectFourGame;

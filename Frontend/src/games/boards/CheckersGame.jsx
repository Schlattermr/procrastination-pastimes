import { useState } from 'react';
import PixelArt from '../../components/PixelArt';
import Cabinet from '../shared/Cabinet';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const SQUARES = Array.from({ length: 64 }, (_, i) => i);
const nameOfSquare = (square) => `${'ABCDEFGH'[square % 8]}${8 - Math.floor(square / 8)}`;

const CheckersTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [chosen, setChosen] = useState(null);
  const [sending, setSending] = useState(false);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next when a round is over
  const yourTurn = game.turn === you;
  const movable = new Set(game.steps.map(({ from }) => from));
  const from = movable.size === 1 ? game.steps[0].from : movable.has(chosen) ? chosen : null; // The only piece that can move is chosen for you
  const targets = new Set(game.steps.filter((step) => step.from === from).map(({ to }) => to));
  const mustJump = game.steps.some(({ jump }) => jump);
  const { outcome, title } = outcomeOf(room, nameOf);
  const countOf = (seat) => game.pieces.filter((piece) => piece.seat === seat).length;

  const click = async (square) => {
    if (sending) return;
    if (movable.has(square)) setChosen(square);
    if (!targets.has(square)) return;
    setSending(true);
    await act('move', { from, to: square });
    setChosen(null);
    setSending(false);
  };

  const [start, end] = [game.path[0], game.path.at(-1)];
  const side = you === 1 ? -1 : 1; // Everyone sees their own pieces at the bottom
  const slide = start !== undefined && { '--dx': side * ((start % 8) - (end % 8)), '--dy': side * (Math.floor(start / 8) - Math.floor(end / 8)) };

  let status = `Waiting for ${nameOf(game.turn)}…`;
  if (yourTurn) status = mustJump ? 'Your turn. You have to jump.' : 'Your turn. Move a piece.';

  return (
    <Cabinet game="checkers" title="Checkers" outcome={over ? outcome : null} options={<button className="button quiet" onClick={leave}>Leave</button>}>
      <ul className="hud tally" aria-label="Pieces left">
        {players.map((player, seat) => <li key={seat} className={game.turn === seat ? 'turn' : ''}><i className={`checker seat-${seat}`} />{nameOf(seat)}: {countOf(seat)}{player.away && ' (away)'}</li>)}
      </ul>
      <p className="status" role="status">{error || (!over && status)}</p>
      {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
      <div className="checker-board">
        {(you === 1 ? [...SQUARES].reverse() : SQUARES).map((square) => {
          if ((Math.floor(square / 8) + square) % 2 === 0) return <span key={square} className="square light" />;
          const piece = game.pieces.find((one) => one.square === square);
          const can = movable.has(square) || targets.has(square);
          const what = piece ? `${piece.seat === you ? 'your' : 'their'} ${piece.king ? 'king' : 'piece'}` : targets.has(square) ? 'move here' : 'empty';
          return (
            <button
              key={square}
              type="button"
              className={`square tap ${targets.has(square) ? 'target' : ''} ${game.path.includes(square) ? 'path' : ''} ${square === from ? 'chosen' : ''}`}
              aria-label={`${nameOfSquare(square)}, ${what}`}
              aria-disabled={!can}
              tabIndex={can ? 0 : -1}
              onClick={() => click(square)}
            >
              {piece && (
                <i
                  key={square === end ? game.path.join() : 'still'}
                  className={`checker seat-${piece.seat} ${movable.has(square) ? 'movable' : ''} ${square === end ? 'moved' : ''}`}
                  style={square === end ? slide : undefined}
                >
                  {piece.king && <PixelArt name="queen" />}
                </i>
              )}
            </button>
          );
        })}
      </div>
    </Cabinet>
  );
};

const CheckersGame = () => <RoomGame name="checkers" title="Checkers" Table={CheckersTable} />;
export default CheckersGame;

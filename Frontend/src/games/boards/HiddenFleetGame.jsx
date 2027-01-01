import { useState } from 'react';
import Cabinet from '../shared/Cabinet';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';

const SIZE = 10;
const CELLS = Array.from({ length: SIZE * SIZE }, (_, i) => i);
const NAMES = { 5: 'Carrier', 4: 'Dreadnought', 3: 'Cruiser', 2: 'Destroyer' };
const cellName = (cell) => `${'ABCDEFGHIJ'[Math.floor(cell / SIZE)]}${(cell % SIZE) + 1}`;

const cellsOf = ({ size, cell, across }) => Array.from({ length: size }, (_, i) => cell + i * (across ? 1 : SIZE));
// Pushes a ship back onto the board if it would stick out
const inside = (ship) => {
  const [row, column] = [Math.floor(ship.cell / SIZE), ship.cell % SIZE];
  const most = SIZE - ship.size;
  return { ...ship, cell: ship.across ? row * SIZE + Math.min(column, most) : Math.min(row, most) * SIZE + column };
};
const isFree = (ship, others) => {
  const taken = new Set(others.flatMap(cellsOf));
  return !cellsOf(ship).some((cell) => taken.has(cell));
};
const shuffled = (ships) => ships.reduce((placed, { size }) => {
  let ship;
  do ship = inside({ size, cell: Math.floor(Math.random() * 100), across: Math.random() < 0.5 }); while (!isFree(ship, placed));
  return [...placed, ship];
}, []);

const Sea = ({ label, ships, shots = [], last, onCell, disabled, describe, chosen, small }) => {
  const shotAt = new Map(shots.map(({ cell, hit }) => [cell, hit]));
  return (
    <div className={`sea ${small ? 'small' : ''}`} role="group" aria-label={label}>
      {ships.map((ship, i) => (
        <i
          key={`${ship.size}-${i}`}
          className={`ship ${ship.sunk ? 'sunk' : ''} ${i === chosen ? 'selected' : ''} ${ship.across ? 'across' : ''}`}
          style={{ gridArea: `${Math.floor(ship.cell / SIZE) + 1} / ${(ship.cell % SIZE) + 1} / span ${ship.across ? 1 : ship.size} / span ${ship.across ? ship.size : 1}` }}
        />
      ))}
      {CELLS.map((cell) => {
        const hit = shotAt.get(cell);
        const props = {
          className: `water ${hit === undefined ? '' : hit ? 'hit' : 'miss'} ${cell === last ? 'last' : ''}`,
          style: { gridArea: `${Math.floor(cell / SIZE) + 1} / ${(cell % SIZE) + 1}` },
        };
        return onCell
          ? <button key={cell} type="button" {...props} className={`${props.className} tap`} aria-label={`${cellName(cell)}${describe(cell, hit)}`} aria-disabled={disabled || hit !== undefined} onClick={() => onCell(cell)} />
          : <span key={cell} {...props} />;
      })}
    </div>
  );
};

const Placing = ({ game, send, sending, waitingFor }) => {
  const [ships, setShips] = useState(game.ships);
  const [chosen, setChosen] = useState(null);
  const [problem, setProblem] = useState('');
  const place = (moved) => {
    const ship = inside(moved);
    if (!isFree(ship, ships.filter((_, i) => i !== chosen))) {
      setProblem('There is another ship in the way.');
      return;
    }
    setProblem('');
    setShips(ships.map((one, i) => (i === chosen ? ship : one)));
  };
  const onCell = (cell) => {
    const there = ships.findIndex((ship) => cellsOf(ship).includes(cell));
    if (there >= 0 && there !== chosen) {
      setProblem('');
      setChosen(there);
    } else if (chosen !== null) {
      place({ ...ships[chosen], cell });
    }
  };

  if (game.ready) {
    return <><p className="status" role="status">Your fleet is ready. Waiting for {waitingFor}…</p><Sea label="Your fleet" ships={game.ships} /></>;
  }
  return (
    <>
      <p className="status" role="status">{problem || (chosen === null ? 'Hide your fleet. Tap a ship to move it.' : `Tap where the ${NAMES[ships[chosen].size].toLowerCase()} should go, or turn it.`)}</p>
      <Sea
        label="Your fleet"
        ships={ships}
        chosen={chosen}
        onCell={onCell}
        describe={(cell) => {
          const there = ships.find((ship) => cellsOf(ship).includes(cell));
          return there ? `, ${NAMES[there.size]}` : '';
        }}
      />
      <div className="buttons sea-buttons">
        <button type="button" className="button quiet" disabled={chosen === null} onClick={() => place({ ...ships[chosen], across: !ships[chosen].across })}>Turn ship</button>
        <button type="button" className="button quiet" onClick={() => { setShips(shuffled(ships)); setChosen(null); setProblem(''); }}>Shuffle</button>
        <button type="button" className="button" disabled={sending} onClick={() => send('place', { ships: ships.map(({ size, cell, across }) => ({ size, cell, across })) })}>Ready</button>
      </div>
    </>
  );
};

const HiddenFleetTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [sending, setSending] = useState(false);
  const other = 1 - you;
  const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next when a round is over
  const yourTurn = game.turn === you;
  const { outcome, title } = outcomeOf(room, nameOf);

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    await act(action, body);
    setSending(false);
  };
  const report = (shot, whose) => {
    if (!shot) return '';
    const sunk = whose.find((ship) => ship.sunk && cellsOf(ship).includes(shot.cell));
    return sunk ? `sank the ${NAMES[sunk.size].toLowerCase()}!` : `${shot.hit ? 'hit' : 'missed'} at ${cellName(shot.cell)}.`;
  };
  const [mine, theirs] = [game.shots.at(-1), game.theirShots.at(-1)];

  return (
    <Cabinet game="hiddenfleet" title="Hidden Fleet" outcome={over ? outcome : null} options={<button className="button quiet" onClick={leave}>Leave</button>}>
      {error && <p className="error" role="alert">{error}</p>}
      {game.placing ? <Placing game={game} send={send} sending={sending} waitingFor={nameOf(other)} /> : (
        <>
          <p className="status" role="status">{!over && (yourTurn ? 'Your turn. Fire at their waters.' : `Waiting for ${nameOf(other)}…`)}</p>
          {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
          <div className="seas">
            <section>
              <h2>{players[other].name}&apos;s waters</h2>
              <Sea
                label={`${players[other].name}'s waters`}
                ships={game.theirShips}
                shots={game.shots}
                last={mine?.cell}
                disabled={!yourTurn}
                onCell={(cell) => yourTurn && !game.shots.some((shot) => shot.cell === cell) && send('fire', { cell })}
                describe={(cell, hit) => (hit === undefined ? '' : hit ? ', hit' : ', miss')}
              />
              <p className="sea-news">{mine ? `You ${report(mine, game.theirShips)}` : ' '}</p>
            </section>
            <section>
              <h2>Your fleet</h2>
              <Sea label="Your fleet" ships={game.ships} shots={game.theirShots} last={theirs?.cell} small />
              <p className="sea-news">{theirs ? `${players[other].name} ${report(theirs, game.ships)}` : ' '}</p>
              {!over && <p className="muted">Still afloat over there: {game.theirSizes.join(', ')}</p>}
            </section>
          </div>
        </>
      )}
    </Cabinet>
  );
};

const HiddenFleetGame = () => <RoomGame name="hiddenfleet" title="Hidden Fleet" Table={HiddenFleetTable} />;
export default HiddenFleetGame;

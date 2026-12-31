import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useRoom } from '../useRoom';
import { useUser } from '../UserContext';
import Cabinet from './Cabinet';

const MAX_PLAYERS = 6;
const isThisComputer = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// A game for several players: the menu, the lobby, and then the game's own Table
const RoomGame = ({ name, title, Table }) => {
  const { room, loading, error, enter, act, leave } = useRoom(name);

  if (loading) return <Cabinet game={name} title={title}><p className="status" role="status">Dealing…</p></Cabinet>;
  if (!room) return <Menu game={name} title={title} enter={enter} error={error} />;
  if (!room.game) return <Lobby name={name} title={title} room={room} act={act} leave={leave} error={error} />;
  return <Table room={room} act={act} leave={leave} error={error} />;
};

const Menu = ({ game, title, enter, error }) => {
  const [params] = useSearchParams();
  const { username } = useUser();
  const [opponents, setOpponents] = useState(1);
  const [typedName, setTypedName] = useState(null);
  const [code, setCode] = useState(params.get('join') ?? '');
  const name = typedName ?? username?.slice(0, 20) ?? '';

  const submit = (action) => (e) => {
    e.preventDefault();
    action();
  };

  return (
    <Cabinet game={game} title={title}>
      <p role="alert" className="error">{error}</p>
      <div className="menus">
        <form className="menu" onSubmit={submit(() => enter('solo', { computers: opponents }))}>
          <h2>Solo</h2>
          <label>
            Computer opponents
            <select value={opponents} onChange={(e) => setOpponents(Number(e.target.value))}>
              {range(1, MAX_PLAYERS - 1).map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <button className="button">Play solo</button>
          <p className="muted">Solo wins count for the leaderboard.</p>
        </form>

        <div className="menu">
          <h2>Multiplayer</h2>
          <label>
            Your name
            <input value={name} onChange={(e) => setTypedName(e.target.value)} maxLength={20} name="player" autoComplete="off" spellCheck={false} form="host-game" required />
          </label>
          <form id="host-game" onSubmit={submit(() => enter('host', { name }))}>
            <button className="button">Host a game</button>
          </form>
          <form className="join" onSubmit={submit(() => name.trim() && enter(`join/${encodeURIComponent(code.trim())}`, { name }))}>
            <input
              aria-label="Game code"
              placeholder="Code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={4}
              name="code"
              autoComplete="off"
              spellCheck={false}
              required
            />
            <button className="button" disabled={!name.trim()}>Join</button>
          </form>
        </div>
      </div>
    </Cabinet>
  );
};

const Lobby = ({ name, title, room, act, leave, error }) => {
  const { code, players, isHost, you } = room;
  const [chosen, setChosen] = useState(0);
  const people = players.length;
  const fewest = people === 1 ? 1 : 0;
  const computers = Math.min(Math.max(chosen, fewest), MAX_PLAYERS - people);

  return (
    <Cabinet game={name} title={title} options={<button className="button quiet" onClick={leave}>Leave</button>}>
      <div className="lobby">
        <h2>Game code</h2>
        <p className="code">{code}</p>
        <p>
          Open <strong>{window.location.origin}/{name}?join={code}</strong> in another window to join.
          {isThisComputer && ' To play on other devices, run "npm run lan" and use the Network address it shows.'}
        </p>
        <h2>Players ({people} of {MAX_PLAYERS})</h2>
        <ul>
          {players.map((player, i) => (
            <li key={player.name}>{player.name}{i === you && ' (you)'}{player.away && ' (away)'}</li>
          ))}
        </ul>
        {isHost ? (
          <form className="menu" onSubmit={(e) => { e.preventDefault(); act('start', { computers }); }}>
            <label>
              Add computer players
              <select value={computers} onChange={(e) => setChosen(Number(e.target.value))}>
                {range(fewest, MAX_PLAYERS - people).map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <button className="button">Start game</button>
          </form>
        ) : (
          <p role="status">Waiting for the host to start…</p>
        )}
        <p role="alert" className="error">{error}</p>
      </div>
    </Cabinet>
  );
};

// Shown by the Table when the game is over
export const RoomResult = ({ room, title, won, act }) => {
  const { username } = useUser();
  return (
    <div className="panel result" role="alert">
      <h2>{title}</h2>
      {room.solo && won && !username && (
        <p><Link to="/login">Log in</Link> before your next win to get on the leaderboard.</p>
      )}
      {room.isHost ? (
        <button className="button" onClick={() => act('start', { computers: room.players.filter((p) => p.computer).length })}>
          Play again
        </button>
      ) : (
        <p>Waiting for the host to start another game…</p>
      )}
    </div>
  );
};

export default RoomGame;

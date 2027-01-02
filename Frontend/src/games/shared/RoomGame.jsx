import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { GAMES } from '../catalog';
import { useRoom } from '../../hooks/useRoom';
import { useUser } from '../../UserContext';
import Cabinet from './Cabinet';
import Invite from './Invite';
import { Earned } from '../../pages/RecordPage';

const NAME_KEY = 'player-name'; // So friends only type their name once

const gameWith = (name) => GAMES.find(({ slug }) => slug === name);
const seatsOf = (name) => gameWith(name).seats;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// A game for several players: the menu, the lobby, and then the game's own Table.
// If playing alone is a different game, Solo shows it, soloText describes it, and api names the controller of the shared one.
const RoomGame = ({ name, title, Table, Solo, soloText, api = name }) => {
  const { room, loading, error, enter: request, act, leave } = useRoom(api);
  const [params] = useSearchParams();
  const soloKey = `${name}-solo`; // So a reload doesn't go back to the menu
  const [alone, setAlone] = useState(() => sessionStorage.getItem(soloKey) !== null);

  if (alone && !room && !loading && !params.has('join')) {
    return <Solo leave={() => { sessionStorage.removeItem(soloKey); setAlone(false); }} />;
  }
  const playAlone = Solo && (() => { sessionStorage.setItem(soloKey, 'yes'); setAlone(true); });

  const enter = async (path, body) => {
    if (room) await leave(); // Invited to another game
    const entered = await request(path, body);
    if (entered) {
      sessionStorage.removeItem(soloKey);
      setAlone(false);
    }
    return entered;
  };
  const invitedElsewhere = params.has('join') && params.get('join').toUpperCase() !== room?.code;

  if (loading) return <Cabinet game={name} title={title}><p className="status" role="status">{error || 'Dealing…'}</p></Cabinet>;
  if (!room || invitedElsewhere) return <Menu game={name} title={title} enter={enter} error={error} playAlone={playAlone} soloText={soloText} />;
  if (!room.game) return <Lobby name={name} title={title} room={room} act={act} leave={leave} error={error} />;
  return <Table room={room} act={act} leave={leave} error={error} />;
};

const Menu = ({ game, title, enter, error, playAlone, soloText }) => {
  const [params, setParams] = useSearchParams();
  const { username } = useUser();
  const [fewest, most] = seatsOf(game);
  const [opponents, setOpponents] = useState(Math.max(fewest - 1, 1));
  const [typedName, setTypedName] = useState(null);
  const [code, setCode] = useState(params.get('join') ?? '');
  const name = typedName ?? username?.slice(0, 20) ?? localStorage.getItem(NAME_KEY) ?? '';
  const invited = params.has('join');

  const submit = (action) => (e) => {
    e.preventDefault();
    action();
  };
  const host = () => {
    localStorage.setItem(NAME_KEY, name);
    enter('host', { name });
  };
  const join = async () => {
    if (!name.trim()) return;
    localStorage.setItem(NAME_KEY, name);
    if (await enter(`join/${encodeURIComponent(code.trim())}`, { name }) && invited) setParams({}, { replace: true });
  };

  if (invited) {
    return (
      <Cabinet game={game} title={title}>
        <form className="menu invited" onSubmit={submit(join)}>
          <h2>You&apos;re invited to play {title}</h2>
          <p role="alert" className="error">{error}</p>
          <label>
            Your name
            <input value={name} onChange={(e) => setTypedName(e.target.value)} maxLength={20} name="player" autoComplete="off" spellCheck={false} required />
          </label>
          <button className="button">Join game {code}</button>
          <button type="button" className="button quiet" onClick={() => { setCode(''); setParams({}, { replace: true }); }}>Play something else</button>
        </form>
      </Cabinet>
    );
  }

  return (
    <Cabinet game={game} title={title}>
      <p role="alert" className="error">{error}</p>
      <div className="menus">
        {!gameWith(game).friendsOnly && <form className="menu" onSubmit={submit(playAlone ?? (() => enter('solo', { computers: opponents })))}>
          <h2>Solo</h2>
          {playAlone && <p>{soloText}</p>}
          {!playAlone && (fewest < most ? (
            <label>
              Computer opponents
              <select value={opponents} onChange={(e) => setOpponents(Number(e.target.value))}>
                {range(fewest - 1, most - 1).map((n) => <option key={n} value={n}>{n || 'None, play alone'}</option>)}
              </select>
            </label>
          ) : <p>{gameWith(game).teams ? 'With a computer as your partner, against two others.' : opponents === 1 ? 'Against the computer.' : `Against ${opponents} computers.`}</p>)}
          <button className="button">Play solo</button>
          <p className="muted">Solo wins count for the leaderboard.</p>
        </form>}

        <div className="menu">
          <h2>Multiplayer</h2>
          {gameWith(game).friendsOnly && <p>For {fewest} to {most} people, each with their own phone or computer.</p>}
          <label>
            Your name
            <input value={name} onChange={(e) => setTypedName(e.target.value)} maxLength={20} name="player" autoComplete="off" spellCheck={false} form="host-game" required />
          </label>
          <form id="host-game" onSubmit={submit(host)}>
            <button className="button">Host a game</button>
          </form>
          <form className="join" onSubmit={submit(join)}>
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
  const [min, max] = seatsOf(name);
  const { friendsOnly } = gameWith(name);
  const fewest = Math.max(min - people, 0);
  const computers = friendsOnly ? 0 : Math.min(Math.max(chosen, fewest), max - people);

  return (
    <Cabinet game={name} title={title} options={<button className="button quiet" onClick={leave}>Leave</button>}>
      <div className="lobby">
        <h2>Game code</h2>
        <p className="code">{code}</p>
        <Invite name={name} code={code} />
        <h2>Players ({people} of {max})</h2>
        <ul>
          {players.map((player, i) => (
            <li key={player.name}>{player.name}{i === you && ' (you)'}{player.away && ' (away)'}</li>
          ))}
        </ul>
        {gameWith(name).teams && <p className="muted">Two friends play as a team. With more, the first and third to join are partners.</p>}
        {isHost ? (
          <form className="menu" onSubmit={(e) => { e.preventDefault(); act('start', { computers }); }}>
            {friendsOnly ? fewest > 0 && <p>{fewest === 1 ? 'One more player has' : `${fewest} more players have`} to join.</p> : fewest < max - people ? (
              <label>
                Add computer players
                <select value={computers} onChange={(e) => setChosen(Number(e.target.value))}>
                  {range(fewest, max - people).map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
            ) : computers > 0 && <p>{computers === 1 ? 'A computer player fills the empty seat.' : `${computers} computer players fill the empty seats.`}</p>}
            <button className="button" disabled={friendsOnly && fewest > 0}>Start game</button>
          </form>
        ) : (
          <p role="status">Waiting for the host to start…</p>
        )}
        <p role="alert" className="error">{error}</p>
      </div>
    </Cabinet>
  );
};

// How a finished game went for this player. More than one winner is a draw, and none means only computers are left.
export const outcomeOf = ({ over, winners, you }, nameOf) => {
  if (over && winners.length === 0) return { outcome: 'lose', title: "You're out of chips." };
  if (!over || winners.length !== 1) return { outcome: null, title: "It's a draw!" };
  return winners[0] === you ? { outcome: 'win', title: 'You won!' } : { outcome: 'lose', title: `${nameOf(winners[0])} won.` };
};

// Shown by the Table when the game is over
export const RoomResult = ({ room, title, won, act }) => {
  const { pathname } = useLocation();
  // Keep the same computers, and let more fill in for people who left if there would be too few players
  const [fewest] = seatsOf(pathname.slice(1));
  const people = room.players.filter((player) => !player.computer && !player.away).length;
  const { friendsOnly } = gameWith(pathname.slice(1));
  const computers = friendsOnly ? 0 : Math.max(room.players.filter((player) => player.computer).length, fewest - people);
  const tooFew = friendsOnly && people < fewest;
  return (
    <div className="panel result" role="alert">
      <h2>{title}</h2>
      {room.solo && <Earned won={won} />}
      {tooFew ? <p>Too few players are left for another game.</p> : room.isHost ? (
        <button className="button" onClick={() => act('start', { computers })}>
          Play again
        </button>
      ) : (
        <p>Waiting for the host to start another game…</p>
      )}
    </div>
  );
};

export default RoomGame;

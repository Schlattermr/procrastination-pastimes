import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { useUser } from '../UserContext';
import Close from '../components/Close';

const days = (count) => `${count} ${count === 1 ? 'day' : 'days'}`;

// The logged-in player's record: null while loading or for guests, undefined if that failed
const useStats = () => {
  const { username, setUsername } = useUser();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (!username) return undefined;
    let gone = false;
    api('stats')
      .then(({ ok, status, data }) => {
        if (gone) return;
        if (status === 401) setUsername(null); // The login has run out
        else setStats(ok ? data : undefined);
      })
      .catch(() => !gone && setStats(undefined));
    return () => { gone = true; };
  }, [username, setUsername]);

  return username ? stats : null;
};

// Shown when a game that counts is over: what the player earned with it
export const Earned = ({ won }) => {
  const { pathname } = useLocation();
  const { username } = useUser();
  const stats = useStats();
  if (!username) return won && <p><Link to="/login" state={{ from: pathname }}>Log in</Link> before your next win to keep your record and get on the leaderboard.</p>;
  const earned = stats?.achievements.filter(({ isNew }) => isNew) ?? [];
  return (
    <>
      {won && stats?.dayStreak > 1 && <p>You&apos;ve won {days(stats.dayStreak)} in a row.</p>}
      {earned.map(({ name, description }) => (
        <p className="earned" key={name}><strong>{name}</strong> {description}</p>
      ))}
    </>
  );
};

// A reminder on the homepage for players with a streak to lose
export const Streak = () => {
  const stats = useStats();
  if (!stats?.dayStreak) return null;
  return <p>Winning streak: {days(stats.dayStreak)}{stats.wonToday ? '. See you tomorrow!' : '. Win today to keep it going.'}</p>;
};

// The best scores for today's Solitaire deal
export const DailyScores = () => {
  const [scores, setScores] = useState(null);
  useEffect(() => {
    api('solitaire/daily/scores')
      .then(({ ok, data }) => ok && Array.isArray(data) && setScores(data))
      .catch(() => {}); // Not worth interrupting a game for
  }, []);
  if (!scores?.length) return null;
  return (
    <div className="daily-scores">
      <h3>Fewest moves today</h3>
      <ol className="score-list">
        {scores.map(({ username, moves }, i) => (
          <li key={username}><span>{i + 1}</span><span className="score-name">{username}</span><span>{moves}</span></li>
        ))}
      </ol>
    </div>
  );
};

// Asks for the password first, since this can't be undone
const DeleteAccount = ({ onDeleted }) => {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await api('auth/delete', { method: 'POST', body: { password } });
      if (response.ok) {
        onDeleted();
        return;
      }
      setMessage(errorMessage(response));
    } catch {
      setMessage("Can't reach the server. Please try again.");
    }
    setBusy(false);
  };
  const cancel = () => {
    setOpen(false);
    setPassword('');
    setMessage('');
  };

  if (!open) return <div><button type="button" className="button quiet" onClick={() => setOpen(true)}>Delete my account</button></div>;
  return (
    <form className="delete-account" aria-labelledby="delete-title" onSubmit={submit}>
      <h2 id="delete-title">Delete your account?</h2>
      <p>Your username, wins, streaks and achievements will be gone for good, and you&apos;ll be logged out on all your devices. This can&apos;t be undone.</p>
      <label>
        Your password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required autoFocus />
      </label>
      <p role="alert" className="error">{message}</p>
      <div className="delete-buttons">
        <button className="button" disabled={busy}>Delete for good</button>
        <button type="button" className="button quiet" onClick={cancel}>Keep my account</button>
      </div>
    </form>
  );
};

// The player's own page
const RecordPage = () => {
  const { username, setUsername } = useUser();
  const { state } = useLocation(); // Where to go back to
  const stats = useStats();
  const [deleted, setDeleted] = useState(false);
  const onDeleted = () => {
    setDeleted(true);
    setUsername(null);
  };

  if (deleted && !username) {
    return (
      <div className="auth record">
        <Close />
        <h1>Goodbye!</h1>
        <p role="status">Your account is deleted, with everything in it. You can still play as a guest.</p>
      </div>
    );
  }

  if (!username) {
    return (
      <div className="auth record">
        <Close />
        <h1>Your record</h1>
        <p><Link to="/login" state={state}>Log in</Link> to keep track of your wins, streaks and achievements.</p>
      </div>
    );
  }
  if (!stats) {
    return (
      <div className="auth record">
        <Close />
        <h1>Your record</h1>
        <p role="status">{stats === null ? 'Loading…' : "Your record isn't available right now."}</p>
        {stats === undefined && <DeleteAccount onDeleted={onDeleted} />}
      </div>
    );
  }

  return (
    <div className="auth record">
      <Close />
      <h1>{username}</h1>
      <dl className="streaks">
        <div><dt>Winning streak</dt><dd>{days(stats.dayStreak)}</dd></div>
        <div><dt>Best streak</dt><dd>{days(stats.bestDayStreak)}</dd></div>
      </dl>
      <section aria-labelledby="games-title">
        <h2 id="games-title">Games</h2>
        <table>
          <thead><tr><th scope="col">Game</th><th scope="col">Won</th><th scope="col">Finished</th></tr></thead>
          <tbody>
            {stats.games.map(({ game, wins, finished, fewestMoves }) => (
              <tr key={game}>
                <th scope="row">{game}{fewestMoves && <span className="muted"> best {fewestMoves} moves</span>}</th>
                <td>{wins}</td><td>{finished}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">Multiplayer games aren&apos;t counted, and Solitaire only counts when you win.</p>
      </section>
      <section aria-labelledby="achievements-title">
        <h2 id="achievements-title">Achievements ({stats.achievements.filter(({ isEarned }) => isEarned).length} of {stats.achievements.length})</h2>
        <ul className="achievements">
          {stats.achievements.map(({ name, description, progress, goal, isEarned }) => (
            <li key={name} className={isEarned ? 'done' : ''}>
              <strong>{name}</strong>
              <span>{description}</span>
              <span className="count">{isEarned ? 'Earned' : `${progress}/${goal}`}</span>
            </li>
          ))}
        </ul>
      </section>
      <DeleteAccount onDeleted={onDeleted} />
    </div>
  );
};

export default RecordPage;

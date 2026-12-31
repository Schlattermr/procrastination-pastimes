import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import PlayingCard from './PlayingCard';

const GAMES = [
  {
    name: 'Solitaire',
    path: '/solitaire',
    blurb: 'Classic Klondike, one card at a time. Unlimited undo.',
    cards: [{ number: 13, suit: 3 }, { number: 12, suit: 2 }, { number: 11, suit: 0 }],
  },
  {
    name: 'Standoff',
    path: '/standoff',
    vsComputer: true, // Only solo wins count
    blurb: 'Pick your battles against the computer, or 2 to 6 players on your network.',
    cards: [{ number: 1, suit: 2 }, { number: 14, suit: 4 }, { number: 7, suit: 3 }],
  },
  {
    name: 'Blackjack',
    path: '/blackjack',
    blurb: 'Beat the dealer to 21, and turn 500 chips into 1,000.',
    cards: [{ number: 1, suit: 3 }, { number: 11, suit: 2 }],
  },
  {
    name: 'Poker',
    path: '/poker',
    vsComputer: true,
    blurb: "Texas Hold'em for play chips, against the computer or 2 to 6 players on your network.",
    cards: [{ number: 10, suit: 2 }, { number: 11, suit: 2 }, { number: 12, suit: 2 }, { number: 13, suit: 2 }, { number: 1, suit: 2 }],
  },
];

const Homepage = () => {
  const [leaders, setLeaders] = useState(null);

  useEffect(() => {
    api('leaderboard')
      .then(({ ok, data }) => setLeaders(ok && Array.isArray(data) ? data : undefined))
      .catch(() => setLeaders(undefined));
  }, []);

  return (
    <div className="home">
      <h1>Procrastination Pastimes</h1>
      <div className="home-games">
        {GAMES.map(({ name, path, blurb, cards, vsComputer }) => (
          <section className="panel" key={name}>
            <h2>{name}</h2>
            <div className="fan" aria-hidden="true">
              {cards.map((card) => <PlayingCard key={card.number} card={card} />)}
            </div>
            <p>{blurb}</p>
            <Link to={path} className="button">Play {name}</Link>
            <h3>Most wins{vsComputer && ' vs computer'}</h3>
            <Leaders rows={leaders?.filter((row) => row.GameName === name)} loading={leaders === null} />
          </section>
        ))}
      </div>
    </div>
  );
};

const Leaders = ({ rows, loading }) => {
  if (loading) return <p className="muted">Loading...</p>;
  if (!rows) return <p className="muted">The leaderboard isn't available right now.</p>;
  if (rows.length === 0) return <p className="muted">No wins yet. Be the first!</p>;
  return (
    <ol className="leaders">
      {rows.map(({ Username, Wins }) => (
        <li key={Username}><span>{Username}</span><span>{Wins}</span></li>
      ))}
    </ol>
  );
};

export default Homepage;

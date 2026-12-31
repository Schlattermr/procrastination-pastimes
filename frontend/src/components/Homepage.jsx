import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api';
import { GAMES } from '../games';
import { FlowLink } from '../PageFlow';
import PlayingCard from './PlayingCard';

const PLACES = ['1st', '2nd', '3rd', '4th', '5th'];
let poweredOn = false; // The lights only come on once per visit

const Homepage = () => {
  const [leaders, setLeaders] = useState(null);
  const [startUp] = useState(!poweredOn);
  const { state } = useLocation();

  useEffect(() => {
    poweredOn = true;
    api('leaderboard')
      .then(({ ok, data }) => setLeaders(ok && Array.isArray(data) ? data : undefined))
      .catch(() => setLeaders(undefined));
  }, []);

  return (
    <div className={`home ${startUp ? 'power-on' : ''}`}>
      <h1>Procrastination Pastimes</h1>
      <div className="floor">
        {GAMES.map(({ name, slug, path, blurb, cards }) => (
          <section className={`cabinet ${slug} ${state?.from === path ? 'zooms' : ''}`} data-path={path} key={slug}>
            <div className="marquee"><h2>{name}</h2></div>
            <div className="bezel">
              <div className="screen">
                <div className="fan" aria-hidden="true">
                  {cards.map((card) => <PlayingCard key={card.number} card={card} />)}
                </div>
              </div>
            </div>
            <div className="deck"><FlowLink to={path} className="button">Play {name}</FlowLink></div>
            <div className="cabinet-body"><p>{blurb}</p></div>
          </section>
        ))}
      </div>
      <Scores leaders={leaders} />
    </div>
  );
};

const Scores = ({ leaders }) => (
  <section className="scores" aria-labelledby="scores-title">
    <h2 id="scores-title">Most wins</h2>
    {!leaders ? (
      <p className="muted">{leaders === null ? 'Loading…' : "The leaderboard isn't available right now."}</p>
    ) : (
      <div className="score-tables">
        {GAMES.map(({ name, slug }) => {
          const rows = leaders.filter((row) => row.GameName === name);
          return (
            <div className={`score-table ${slug}`} key={slug}>
              <h3>{name}</h3>
              {rows.length === 0 ? <p className="muted">No wins yet. Be the first!</p> : (
                <ol>
                  {rows.map(({ Username, Wins }, i) => (
                    <li key={Username}><span>{PLACES[i]}</span><span className="score-name">{Username}</span><span>{Wins}</span></li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    )}
    <p className="muted">For Standoff and Poker, only wins against the computer count.</p>
  </section>
);

export default Homepage;

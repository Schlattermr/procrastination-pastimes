import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api';
import { useArcade } from '../arcade/Arcade';
import { GAMES, ROOMS } from '../games/catalog';
import { FlowLink } from '../PageFlow';
import ArcadeTour from '../arcade/ArcadeTour';
import Featured from '../components/Featured';
import GameScores from '../components/GameScores';
import Picture from '../games/shared/Picture';
import { LegalLinks } from './LegalPage';
import { Streak } from './RecordPage';

let poweredOn = false; // The lights only come on once per visit

const Homepage = () => {
  const { is3D } = useArcade();
  const [leaders, setLeaders] = useState(null); // null while loading, undefined if that failed

  useEffect(() => {
    api('leaderboard')
      .then(({ ok, data }) => setLeaders(ok && Array.isArray(data) ? data : undefined))
      .catch(() => setLeaders(undefined));
  }, []);

  return is3D ? <ArcadeTour leaders={leaders} /> : <FlatFloor leaders={leaders} />;
};

// The arcade floor for devices that can't show the 3D room
const FlatFloor = ({ leaders }) => {
  const [startUp] = useState(!poweredOn);
  const { state } = useLocation();
  useEffect(() => { poweredOn = true; }, []);

  return (
    <div className={`home ${startUp ? 'power-on' : ''}`}>
      <h1>Procrastination Pastimes</h1>
      <Featured />
      <div className="daily"><Streak /><FlowLink to="/solitaire?daily=1" className="button gold">Today&apos;s Solitaire deal</FlowLink></div>
      {ROOMS.map(({ name: room, games }) => (
        <section key={room} aria-label={room}>
          <h2 className="room-name">{room}</h2>
          <div className="floor">
            {games.map(({ name, slug, path, blurb, cards }) => (
              <section className={`cabinet ${slug} ${state?.from === path ? 'zooms' : ''}`} data-path={path} key={slug}>
                <div className="marquee"><h2>{name}</h2></div>
                <div className="bezel">
                  <div className="screen">
                    <div className="fan" aria-hidden="true">
                      {cards.map((card, i) => <Picture key={i} card={card} />)}
                    </div>
                  </div>
                </div>
                <div className="deck"><FlowLink to={path} className="button">Play {name}</FlowLink></div>
                <div className="cabinet-body"><p>{blurb}</p></div>
              </section>
            ))}
          </div>
        </section>
      ))}
      <section className="scores" aria-labelledby="scores-title">
        <h2 id="scores-title">Most wins</h2>
        <div className="score-tables">
          {GAMES.filter(({ friendsOnly }) => !friendsOnly).map((game) => (
            <div className={`score-table ${game.slug}`} key={game.slug}>
              <h3>{game.name}</h3>
              <GameScores game={game} leaders={leaders} />
            </div>
          ))}
        </div>
        <p className="muted">For games with several players, only solo wins count.</p>
      </section>
      <LegalLinks />
    </div>
  );
};

export default Homepage;

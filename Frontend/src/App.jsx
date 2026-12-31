import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource/bungee/latin-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import { api } from './api';
import { Arcade } from './Arcade';
import AuthPage from './components/AuthPage';
import BlackjackGame from './components/BlackjackGame';
import CrazyEightsGame from './components/CrazyEightsGame';
import Failure from './components/Failure';
import HeartsGame from './components/HeartsGame';
import Homepage from './components/Homepage';
import MemoryGame from './components/MemoryGame';
import PokerGame from './components/PokerGame';
import RecordPage from './components/Progress';
import Settings, { MuteButton, Sounds } from './components/Settings';
import SolitaireGame from './components/SolitaireGame';
import StandoffGame from './components/StandoffGame';
import VideoPokerGame from './components/VideoPokerGame';
import { GAMES } from './games';
import { FlowLink, PageFlow } from './PageFlow';
import { UserProvider, useUser } from './UserContext';
import './app.css';

const NavBar = () => {
  const { username, setUsername } = useUser();
  const { pathname } = useLocation();

  // The games don't all fit on a small screen, so keep the current one in sight
  useEffect(() => {
    const show = () => document.querySelector('.nav-games .active')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
    show();
    document.fonts?.ready.then(show); // The names change width with their font
    window.addEventListener('resize', show); // Such as turning a phone
    return () => window.removeEventListener('resize', show);
  }, [pathname, username]);

  const logOut = async () => {
    try {
      if ((await api('auth/logout', { method: 'POST' })).ok) setUsername(null);
    } catch {
      // Still logged in; the button stays so they can try again
    }
  };

  return (
    <nav className="nav">
      <FlowLink to="/homepage" className="nav-title">Arcade</FlowLink>
      <span className="nav-games">
        {GAMES.map(({ name, slug, path }) => <FlowLink nav key={slug} to={path} className={slug}>{name}</FlowLink>)}
      </span>
      <span className="nav-user">
        <MuteButton />
        <Settings />
        {username ? (
          <>
            <FlowLink to="/record" className="nav-name">{username}</FlowLink>
            <button className="button quiet" onClick={logOut}>Log out</button>
          </>
        ) : (
          <FlowLink to="/login" className="button quiet">Log in</FlowLink>
        )}
      </span>
    </nav>
  );
};

const Pages = () => {
  const { pathname } = useLocation();
  return (
    <Failure key={pathname}>
      <Routes>
        <Route path="/homepage" element={<Homepage />} />
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
        <Route path="/record" element={<RecordPage />} />
        <Route path="/standoff" element={<StandoffGame />} />
        <Route path="/blackjack" element={<BlackjackGame />} />
        <Route path="/poker" element={<PokerGame />} />
        <Route path="/solitaire" element={<SolitaireGame />} />
        <Route path="/crazyeights" element={<CrazyEightsGame />} />
        <Route path="/hearts" element={<HeartsGame />} />
        <Route path="/memory" element={<MemoryGame />} />
        <Route path="/videopoker" element={<VideoPokerGame />} />
        <Route path="*" element={<Navigate to="/homepage" replace />} />
      </Routes>
    </Failure>
  );
};

const App = () => (
  <UserProvider>
    <Arcade>
      <PageFlow />
      <Sounds />
      <a className="skip-link" href="#main">Skip to the game</a>
      <NavBar />
      <main id="main" tabIndex={-1}>
        <Pages />
      </main>
    </Arcade>
  </UserProvider>
);

export default App;

import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource/bungee/latin-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import { api } from './api';
import { Arcade } from './arcade/Arcade';
import AuthPage from './pages/AuthPage';
import BlackjackGame from './games/cards/BlackjackGame';
import CrazyEightsGame from './games/cards/CrazyEightsGame';
import Failure from './components/Failure';
import HeartsGame from './games/cards/HeartsGame';
import AndersonUnoGame from './games/cards/AndersonUnoGame';
import Homepage from './pages/Homepage';
import MemoryGame from './games/cards/MemoryGame';
import PokerGame from './games/cards/PokerGame';
import ControlRoomGame from './games/party/ControlRoomGame';
import BabyGame from './games/party/BabyGame';
import FridgeGame from './games/party/FridgeGame';
import JuryGame from './games/party/JuryGame';
import ScavengerGame from './games/party/ScavengerGame';
import VolumeKnobGame from './games/party/VolumeKnobGame';
import RecordPage from './pages/RecordPage';
import Settings, { MuteButton, Sounds } from './components/Settings';
import SolitaireGame from './games/cards/SolitaireGame';
import StandoffGame from './games/cards/StandoffGame';
import VideoPokerGame from './games/cards/VideoPokerGame';
import BattleshipGame from './games/boards/BattleshipGame';
import CheckersGame from './games/boards/CheckersGame';
import ConnectFourGame from './games/boards/ConnectFourGame';
import MinesweeperGame from './games/boards/MinesweeperGame';
import TwentyFortyEightGame from './games/boards/TwentyFortyEightGame';
import { AllFivesGame, DominoesGame } from './games/dominoes/DominoMatch';
import FortyTwoGame from './games/dominoes/FortyTwoGame';
import MexicanTrainGame from './games/dominoes/MexicanTrainGame';
import { enterRoom, roomOf, ROOMS } from './games/catalog';
import { FlowLink, PageFlow } from './PageFlow';
import { UserProvider, useUser } from './UserContext';
import './app.css';

const NavBar = () => {
  const { username, setUsername } = useUser();
  const { pathname } = useLocation();
  const roomIndex = roomOf(pathname);
  useEffect(() => enterRoom(roomIndex), [roomIndex]);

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
        {ROOMS[roomIndex].games.map(({ name, slug, path }) => <FlowLink nav key={slug} to={path} className={slug}>{name}</FlowLink>)}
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
        <Route path="/connectfour" element={<ConnectFourGame />} />
        <Route path="/checkers" element={<CheckersGame />} />
        <Route path="/battleship" element={<BattleshipGame />} />
        <Route path="/minesweeper" element={<MinesweeperGame />} />
        <Route path="/2048" element={<TwentyFortyEightGame />} />
        <Route path="/dominoes" element={<DominoesGame />} />
        <Route path="/allfives" element={<AllFivesGame />} />
        <Route path="/anderson" element={<AndersonUnoGame />} />
        <Route path="/mexicantrain" element={<MexicanTrainGame />} />
        <Route path="/fortytwo" element={<FortyTwoGame />} />
        <Route path="/jury" element={<JuryGame />} />
        <Route path="/controlroom" element={<ControlRoomGame />} />
        <Route path="/scavenger" element={<ScavengerGame />} />
        <Route path="/volumeknob" element={<VolumeKnobGame />} />
        <Route path="/fridge" element={<FridgeGame />} />
        <Route path="/thebaby" element={<BabyGame />} />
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

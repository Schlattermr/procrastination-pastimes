import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api';
import AuthPage from './components/AuthPage';
import BlackjackGame from './components/BlackjackGame';
import Homepage from './components/Homepage';
import PokerGame from './components/PokerGame';
import SolitaireGame from './components/SolitaireGame';
import StandoffGame from './components/StandoffGame';
import { UserProvider, useUser } from './UserContext';
import './app.css';

const NavBar = () => {
  const { username, setUsername } = useUser();

  const logOut = async () => {
    try {
      if ((await api('auth/logout', { method: 'POST' })).ok) setUsername(null);
    } catch {
      // Still logged in; the button stays so they can try again
    }
  };

  return (
    <nav className="nav">
      <Link to="/homepage" className="nav-title">Procrastination Pastimes</Link>
      <Link to="/solitaire">Solitaire</Link>
      <Link to="/standoff">Standoff</Link>
      <Link to="/blackjack">Blackjack</Link>
      <Link to="/poker">Poker</Link>
      <span className="nav-user">
        {username ? (
          <>
            <span className="nav-name">{username}</span>
            <button className="button quiet" onClick={logOut}>Log out</button>
          </>
        ) : (
          <Link to="/login" className="button quiet">Log in</Link>
        )}
      </span>
    </nav>
  );
};

const App = () => (
  <UserProvider>
    <NavBar />
    <main>
      <Routes>
        <Route path="/homepage" element={<Homepage />} />
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
        <Route path="/standoff" element={<StandoffGame />} />
        <Route path="/blackjack" element={<BlackjackGame />} />
        <Route path="/poker" element={<PokerGame />} />
        <Route path="/solitaire" element={<SolitaireGame />} />
        <Route path="*" element={<Navigate to="/homepage" replace />} />
      </Routes>
    </main>
  </UserProvider>
);

export default App;

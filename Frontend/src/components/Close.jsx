import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GAMES } from '../games/catalog';

// Closes a page that lies on top of the arcade, such as the login, and goes back to the game it was opened from. Escape does the same.
const Close = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const target = GAMES.some(({ path }) => path === state?.from) ? state.from : '/homepage';

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) navigate(target);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, target]);

  return (
    <button type="button" className="button quiet icon close" aria-label="Close" title="Close" onClick={() => navigate(target)}>
      <svg viewBox="0 0 7 7" width="16" height="16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M0 0h2v1h1v1h1v-1h1v-1h2v2h-1v1h-1v1h1v1h1v2h-2v-1h-1v-1h-1v1h-1v1h-2v-2h1v-1h1v-1h-1v-1h-1z" />
      </svg>
    </button>
  );
};

export default Close;

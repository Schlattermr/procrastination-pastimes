import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';

const OFFLINE = "Can't reach the game server. Check that the API is running.";

// Loads the game in progress, or starts a new one, and sends moves to the server.
// A variant, such as Solitaire's daily deal, is a separate game that is started in its own way.
export function useGame(name, variant) {
  const storageKey = variant ? `${name}-${variant}-game` : `${name}-game`;
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const busy = useRef(false);

  const request = useCallback(
    async (path, options) => {
      if (busy.current) return null;
      busy.current = true;
      try {
        const response = await api(path, options);
        if (response.ok) {
          localStorage.setItem(storageKey, response.data.id);
          setGame(response.data);
          setError('');
        }
        return response;
      } catch {
        setError(OFFLINE);
        return null;
      } finally {
        busy.current = false;
      }
    },
    [storageKey]
  );

  const newGame = useCallback(async () => {
    const response = await request(variant ? `${name}/${variant}` : name, { method: 'POST' });
    if (response && !response.ok) setError(errorMessage(response));
    return response?.ok ?? false;
  }, [name, variant, request]);

  // Returns the new state, or null if the move was rejected
  const act = useCallback(
    async (action, body) => {
      const response = await request(`${name}/${localStorage.getItem(storageKey)}/${action}`, { method: 'POST', body });
      // Another tab may have changed this game, so show how it really is
      if (response?.status === 400) await request(`${name}/${localStorage.getItem(storageKey)}`);
      if (response?.status === 404) setError('This game has expired. Start a new one.');
      return response?.ok ? response.data : null;
    },
    [name, request, storageKey]
  );

  useEffect(() => {
    (async () => {
      const id = localStorage.getItem(storageKey);
      const response = id && (await request(`${name}/${id}`));
      if (!id || (response && !response.ok)) await newGame();
    })();
  }, [name, newGame, request, storageKey]);

  return { game, error, newGame, act };
}

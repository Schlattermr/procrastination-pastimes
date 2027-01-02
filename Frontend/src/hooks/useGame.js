import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '../api';

const OFFLINE = "Can't reach the game server. Trying again…";
const RETRY_MS = 4000;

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

  // Returns the new state, false if the move isn't allowed, or null if it wasn't sent or the server had a problem
  const act = useCallback(
    async (action, body) => {
      const response = await request(`${name}/${localStorage.getItem(storageKey)}/${action}`, { method: 'POST', body });
      // Another tab may have changed this game, so show how it really is
      if (response?.status === 400) await request(`${name}/${localStorage.getItem(storageKey)}`);
      if (response?.status === 404) setError('This game has expired. Start a new one.');
      if (response?.ok) return response.data;
      return response?.status === 400 ? false : null;
    },
    [name, request, storageKey]
  );

  // For games that go on by themselves
  const refresh = useCallback(() => request(`${name}/${localStorage.getItem(storageKey)}`), [name, request, storageKey]);

  // Keeps trying until there is a game, for example while the server restarts. Only a game that's really gone is replaced.
  useEffect(() => {
    let gone = false;
    let timer;
    const load = async () => {
      const id = localStorage.getItem(storageKey);
      const response = id && (await request(`${name}/${id}`));
      if (gone || response?.ok) return;
      if (id && response?.status !== 404) setError(OFFLINE);
      else if (await newGame()) return;
      if (!gone) timer = setTimeout(load, RETRY_MS);
    };
    load();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [name, newGame, request, storageKey]);

  return { game, error, newGame, act, refresh };
}

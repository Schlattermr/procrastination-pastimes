import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '../api';

const POLL_MS = 1000;
const LIVE_POLL_MS = 500; // For games in which speed matters
const REVEAL_MS = 2000;
const OFFLINE = "Can't reach the game server. Trying again…";

// The server is already past a finished round when the players hear of it. This is true for a while after
// the number of the last round went up, so its result can be shown first.
export function useReveal(lastNumber) {
  const [seen, setSeen] = useState(lastNumber);
  if (lastNumber < seen) setSeen(lastNumber); // A new game starts counting from zero again

  const revealing = lastNumber > seen;
  useEffect(() => {
    if (!revealing) return undefined;
    const timer = setTimeout(() => setSeen(lastNumber), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [revealing, lastNumber]);
  return revealing;
}

// This window's seat in a game with several players. It's kept in sessionStorage, which each window has its own copy of,
// so several windows can play against each other.
export function useRoom(name) {
  const storageKey = `${name}-seat`;
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(() => sessionStorage.getItem(storageKey) !== null);
  const [error, setError] = useState('');
  const acting = useRef(0); // Moves that are on their way
  const latest = useRef(0); // Ignore responses that arrive after a newer request was sent

  const request = useCallback(async (path, body) => {
    const number = ++latest.current;
    if (body) acting.current++;
    try {
      const response = await api(`${name}/${path}`, body ? { method: 'POST', body } : undefined);
      if (number !== latest.current) return response.ok;
      if (response.ok) {
        sessionStorage.setItem(storageKey, `${response.data.code}/${response.data.seatId}`);
        setRoom(response.data);
        setError('');
      } else {
        if (response.status === 404) {
          sessionStorage.removeItem(storageKey);
          setRoom(null);
        }
        setError(errorMessage(response));
      }
      return response.ok;
    } catch {
      if (number === latest.current) setError(OFFLINE);
      return false;
    } finally {
      if (body) acting.current--;
    }
  }, [name, storageKey]);

  const act = useCallback((action, body = {}) => request(`${sessionStorage.getItem(storageKey)}/${action}`, body), [request, storageKey]);

  const leave = useCallback(async () => {
    const seat = sessionStorage.getItem(storageKey);
    sessionStorage.removeItem(storageKey);
    latest.current++;
    setRoom(null);
    setError('');
    // If this fails, the server notices later that this player is gone
    await api(`${name}/${seat}/leave`, { method: 'POST' }).catch(() => {});
  }, [name, storageKey]);

  // Pick up where this window left off
  useEffect(() => {
    let gone = false;
    let timer;
    const load = async () => {
      const seat = sessionStorage.getItem(storageKey);
      const found = !seat || await request(seat);
      if (gone) return;
      // The seat is only forgotten if the game is gone. Otherwise the server may be restarting, so keep trying.
      if (!found && sessionStorage.getItem(storageKey) !== null) timer = setTimeout(load, POLL_MS * 2);
      else setLoading(false);
    };
    load();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [request, storageKey]);

  // Keep up with the other players, and with a computer that takes its time
  const isLive = room?.game?.live === true;
  const isShared = room !== null && (!room.solo || isLive);
  useEffect(() => {
    if (!isShared) return undefined;
    let waiting = false;
    const poll = async () => {
      const seat = sessionStorage.getItem(storageKey);
      if (waiting || acting.current || !seat) return;
      waiting = true;
      await request(seat);
      waiting = false;
    };
    const timer = setInterval(poll, isLive ? LIVE_POLL_MS : POLL_MS);
    // Browsers slow timers down in the background, so catch up as soon as the window is visible
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [isShared, isLive, request, storageKey]);

  return { room, loading, error, enter: request, act, leave };
}

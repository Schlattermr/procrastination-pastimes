import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';

const STORAGE_KEY = 'standoff-seat';
const POLL_MS = 1000;
const OFFLINE = "Can't reach the game server. Trying again...";

// This window's seat at a Standoff table. It's kept in sessionStorage, which each window has its own copy of,
// so several windows can play against each other.
export function useStandoffRoom() {
  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(() => sessionStorage.getItem(STORAGE_KEY) !== null);
  const [error, setError] = useState('');
  const latest = useRef(0); // Ignore responses that arrive after a newer request was sent

  const request = useCallback(async (path, body) => {
    const number = ++latest.current;
    try {
      const response = await api(`standoff/${path}`, body ? { method: 'POST', body } : undefined);
      if (number !== latest.current) return response.ok;
      if (response.ok) {
        sessionStorage.setItem(STORAGE_KEY, `${response.data.code}/${response.data.seatId}`);
        setRoom(response.data);
        setError('');
      } else {
        if (response.status === 404) {
          sessionStorage.removeItem(STORAGE_KEY);
          setRoom(null);
        }
        setError(errorMessage(response));
      }
      return response.ok;
    } catch {
      if (number === latest.current) setError(OFFLINE);
      return false;
    }
  }, []);

  const act = useCallback((action, body = {}) => request(`${sessionStorage.getItem(STORAGE_KEY)}/${action}`, body), [request]);

  const leave = useCallback(async () => {
    const seat = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    latest.current++;
    setRoom(null);
    setError('');
    // If this fails, the server notices later that this player is gone
    await api(`standoff/${seat}/leave`, { method: 'POST' }).catch(() => {});
  }, []);

  // Pick up where this window left off
  useEffect(() => {
    const seat = sessionStorage.getItem(STORAGE_KEY);
    if (seat) request(seat).finally(() => setLoading(false));
  }, [request]);

  // Keep up with the other players
  const isShared = room !== null && !room.solo;
  useEffect(() => {
    if (!isShared) return undefined;
    let waiting = false;
    const poll = async () => {
      const seat = sessionStorage.getItem(STORAGE_KEY);
      if (waiting || !seat) return;
      waiting = true;
      await request(seat);
      waiting = false;
    };
    const timer = setInterval(poll, POLL_MS);
    // Browsers slow timers down in the background, so catch up as soon as the window is visible
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [isShared, request]);

  return { room, loading, error, enter: request, act, leave };
}

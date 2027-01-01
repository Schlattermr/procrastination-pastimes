import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GAMES, ROOMS } from '../games/catalog';
import { useSettings } from '../settings';

// Devices that would draw the room without a graphics chip get the flat arcade floor instead
const canShowRoom = () => {
  if (!window.WebGL2RenderingContext) return false;
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
};

const viewOf = (path) => {
  const game = GAMES.find((one) => one.path === path);
  if (game) return { kind: 'game', slug: game.slug };
  return { kind: ['/login', '/register', '/record', '/privacy', '/terms', '/refunds'].includes(path) ? 'desk' : 'home' };
};

const ArcadeContext = createContext({ supported: false, is3D: false, room: null });
export const useArcade = () => useContext(ArcadeContext);

// Draws the 3D arcade behind every page, and flies the camera when the page changes.
export const Arcade = ({ children }) => {
  const [supported, setSupported] = useState(canShowRoom);
  const settings = useSettings();
  const is3D = supported && settings.room !== 'off';
  const [room, setRoom] = useState(null);
  const [losses, setLosses] = useState(0); // Times the graphics chip dropped the picture, for example after the computer slept
  const canvasRef = useRef(null);
  const { pathname } = useLocation();
  const shown = useRef(null);

  useEffect(() => {
    if (!is3D) return undefined;
    let created;
    let gone = false;
    const canvas = canvasRef.current;
    const onLost = () => (losses < 3 ? setLosses(losses + 1) : setSupported(false));
    canvas.addEventListener('webglcontextlost', onLost);
    import('./room')
      .then(({ createRoom }) => createRoom(canvas, ROOMS))
      .then((made) => {
        if (gone) made.dispose();
        else setRoom(created = made);
      })
      .catch((error) => {
        console.error(error);
        if (!gone) setSupported(false);
      });
    return () => {
      gone = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      created?.dispose();
      setRoom(null);
      shown.current = null;
    };
  }, [is3D, losses]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('is-3d', is3D);
  }, [is3D]);

  useEffect(() => {
    if (!room) return;
    const view = viewOf(pathname);
    if (view.kind === shown.current?.kind && view.slug === shown.current.slug) return;
    room.show(view, !shown.current);
    shown.current = view;
  }, [room, pathname]);

  useEffect(() => room?.setQuality(settings.room), [room, settings]);

  return (
    <ArcadeContext value={{ supported, is3D, room }}>
      {is3D && <canvas key={losses} ref={canvasRef} className={`arcade-room ${room ? 'lit' : ''} ${viewOf(pathname).kind === 'home' ? '' : 'dimmed'}`} aria-hidden="true" />}
      {children}
    </ArcadeContext>
  );
};

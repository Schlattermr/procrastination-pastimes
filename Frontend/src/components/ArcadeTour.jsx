import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useArcade } from '../Arcade';
import { GAMES } from '../games';
import { FlowLink } from '../PageFlow';
import { play } from '../sound';
import GameScores from './GameScores';
import Rules from './Rules';

const STOPS = ['The whole arcade', ...GAMES.map(({ name }) => name)];
const DRAG = 6; // Pixels the pointer moves before a click becomes a drag
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The arcade floor in 3D. It's a row of screen-wide stops that scrolls sideways, and the camera follows the scroll position.
const ArcadeTour = ({ leaders }) => {
  const { room } = useArcade();
  const navigate = useNavigate();
  const { state, pathname } = useLocation();
  const trackRef = useRef(null);
  const drag = useRef(null);
  const [stop, setStop] = useState(() => GAMES.findIndex(({ path }) => path === state?.from) + 1);
  const firstStop = useRef(stop);

  const goTo = useCallback((index) => {
    const track = trackRef.current;
    const next = Math.min(Math.max(index, 0), GAMES.length);
    track.scrollTo({ left: next * track.clientWidth, behavior: calm() ? 'instant' : 'smooth' });
  }, []);

  // Start at the machine the player just left
  useLayoutEffect(() => {
    const track = trackRef.current;
    track.scrollTo({ left: firstStop.current * track.clientWidth, behavior: 'instant' });
    room?.setStop(firstStop.current);
  }, [room]);

  useEffect(() => {
    if (leaders) room?.setLeaders(leaders);
  }, [room, leaders]);

  useEffect(() => {
    const track = trackRef.current;
    let current = firstStop.current;
    let quiet = 0; // One turn of the wheel is one stop, however long its events keep coming
    let locked = 0;

    const onScroll = () => {
      const position = track.scrollLeft / track.clientWidth;
      room?.setStop(position);
      if (Math.round(position) !== current) setStop(current = Math.round(position));
    };
    const onWheel = (e) => {
      if (e.target.closest('dialog')) return;
      const page = track.children[current];
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || page.scrollHeight > page.clientHeight + 1) return;
      e.preventDefault();
      const now = performance.now();
      if ((now > quiet || now > locked + 500) && now > locked) {
        goTo(current + Math.sign(e.deltaY));
        locked = now + 420;
      }
      quiet = now + 140;
    };
    const onKey = (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      goTo(current + step);
    };
    const onResize = () => track.scrollTo({ left: current * track.clientWidth, behavior: 'instant' });

    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [room, goTo]);

  // Touch screens scroll by themselves; this lets a mouse drag the room along
  const onPointerDown = (e) => {
    drag.current = null;
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('a, button, dialog')) return;
    drag.current = { x: e.clientX, left: trackRef.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e) => {
    const track = trackRef.current;
    const from = drag.current;
    if (from && e.buttons) {
      if (!from.moved && Math.abs(e.clientX - from.x) > DRAG) {
        from.moved = true;
        track.setPointerCapture(e.pointerId);
        track.classList.add('dragging');
      }
      if (from.moved) track.scrollLeft = from.left - (e.clientX - from.x);
    } else if (e.pointerType === 'mouse') {
      const path = e.target.closest('a, button, dialog') ? null : room?.pick(e.clientX, e.clientY);
      room?.hover(path ?? null);
      track.style.cursor = path ? 'pointer' : '';
    }
  };
  const endDrag = (e) => {
    const track = trackRef.current;
    if (!drag.current?.moved) return;
    track.classList.remove('dragging');
    const pulled = drag.current.x - e.clientX;
    const start = Math.round(drag.current.left / track.clientWidth);
    goTo(Math.abs(pulled) > track.clientWidth * 0.12 ? start + Math.sign(pulled) : start);
  };
  const onClick = (e) => {
    if (drag.current?.moved || e.target.closest('a, button, dialog')) return;
    const path = room?.pick(e.clientX, e.clientY);
    if (!path) return;
    play('press');
    navigate(path, { state: { from: pathname } });
  };

  return (
    <div className="tour">
      <div
        className="track"
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => room?.hover(null)}
        onClick={onClick}
      >
        <section className="stop overview">
          <h1>Procrastination Pastimes</h1>
          <p>Pick a machine to play, or scroll to walk along the row.</p>
        </section>
        {GAMES.map((game) => (
          <section className={`stop ${game.slug}`} key={game.slug}>
            <div className="stop-text">
              <h2>{game.name}</h2>
              <p>{game.blurb}</p>
              <div className="stop-buttons">
                <FlowLink to={game.path} className="button">Play {game.name}</FlowLink>
                <Rules game={game.slug} title={game.name} />
              </div>
              <div className="stop-scores">
                <h3>Most wins</h3>
                <GameScores game={game} leaders={leaders} />
                {game.players && <p className="muted">Only wins against the computer count.</p>}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="stops" role="group" aria-label="Walk through the arcade">
        <button className="button quiet step" aria-label="Previous" disabled={stop === 0} onClick={() => goTo(stop - 1)}><Arrow /></button>
        {STOPS.map((name, i) => (
          <button key={name} className={`dot ${GAMES[i - 1]?.slug ?? ''}`} aria-label={name} aria-current={i === stop || undefined} onClick={() => goTo(i)} />
        ))}
        <button className="button quiet step next" aria-label="Next" disabled={stop === GAMES.length} onClick={() => goTo(stop + 1)}><Arrow /></button>
      </div>
    </div>
  );
};

const Arrow = () => (
  <svg viewBox="0 0 7 9" width="14" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M4 0h2v2h-2zM2 2h2v2h-2zM0 4h2v1h-2zM2 5h2v2h-2zM4 7h2v2h-2z" />
  </svg>
);

export default ArcadeTour;

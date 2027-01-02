import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useArcade } from './Arcade';
import { enterRoom, roomOf, ROOMS } from '../games/catalog';
import { FlowLink } from '../PageFlow';
import { isCalm } from '../settings';
import { play } from '../audio/sound';
import Featured from '../components/Featured';
import GameScores from '../components/GameScores';
import PixelArt from '../components/PixelArt';
import { LegalLinks } from '../pages/LegalPage';
import { Streak } from '../pages/RecordPage';
import Rules from '../games/shared/Rules';

const START = { name: 'The whole room', short: 'Room', topper: 'arcade' };
const DRAG = 6; // Pixels the pointer moves before a click becomes a drag
const FLICK = 0.5; // Pixels per millisecond that count as a quick swipe

// The arcade in 3D: a switch for the rooms, and the machines of the current one
const ArcadeTour = ({ leaders }) => {
  const { room } = useArcade();
  const { state } = useLocation();
  const [index, setIndex] = useState(() => roomOf(state?.from));

  useLayoutEffect(() => { room?.enter(index); }, [room]); // eslint-disable-line react-hooks/exhaustive-deps
  const goToRoom = (next) => {
    if (next === index) return;
    // Through the doorway on the right to the next room, or on the left to the one before it
    const steps = (next - index + ROOMS.length) % ROOMS.length;
    const isRight = steps === 1 || (steps !== ROOMS.length - 1 && next > index);
    room?.enter(next, isRight ? 1 : -1);
    enterRoom(next);
    setIndex(next);
  };

  return (
    <div className="tour">
      <div className="room-switch" role="group" aria-label="Rooms">
        {ROOMS.map(({ name }, i) => <button key={name} type="button" className="button quiet" aria-label={name} aria-pressed={i === index} onClick={() => goToRoom(i)}>{name.replace(' Room', '')}{name.endsWith(' Room') && <span>&nbsp;Room</span>}</button>)}
      </div>
      <Row key={index} games={ROOMS[index].games} title={ROOMS[index].name} leaders={leaders} goToRoom={goToRoom} />
    </div>
  );
};

// It's a row of screen-wide stops that scrolls sideways, and the camera follows the scroll position.
const Row = ({ games, title, leaders, goToRoom }) => {
  const { room } = useArcade();
  const navigate = useNavigate();
  const { state, pathname } = useLocation();
  const stops = [START, ...games];
  const count = stops.length;
  const trackRef = useRef(null);
  const drag = useRef(null);
  const gliding = useRef(0);
  const [stop, setStop] = useState(() => games.findIndex(({ path }) => path === state?.from) + 1);
  const firstStop = useRef(stop);

  const around = useCallback((index) => (index + count) % count, [count]); // The arrows go round: before the first stop comes the last
  const goTo = useCallback((index) => {
    const track = trackRef.current;
    const next = Math.min(Math.max(index, 0), count - 1);
    const far = Math.abs(next - track.scrollLeft / track.clientWidth) > 1.5;
    if (far) room?.leap(next); // Straight there, instead of past every machine in between
    track.scrollTo({ left: next * track.clientWidth, behavior: far || isCalm() ? 'instant' : 'smooth' });
  }, [room, count]);

  // While a swipe pulls the room along, the browser's own snapping is off: it would pick the next stop too eagerly
  const pull = useCallback((from, distance) => {
    const track = trackRef.current;
    clearTimeout(gliding.current);
    track.classList.add('dragging');
    const width = track.clientWidth;
    track.scrollLeft = from * width + Math.min(Math.max(distance, -width), width); // One stop at a time
  }, []);
  // Past halfway, or most of the way there with a quick swipe, goes to the next stop. Anything less goes back.
  const release = useCallback((from, distance, speed = 0) => {
    const track = trackRef.current;
    const share = Math.abs(distance) / track.clientWidth;
    const flicked = share > 0.3 && Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(distance);
    goTo(share > 0.5 || flicked ? from + Math.sign(distance) : from);
    gliding.current = setTimeout(() => track.classList.remove('dragging'), 700); // Snapping would cut the glide short
  }, [goTo]);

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
    let swipe = null; // On a trackpad: { from, distance, speed, … }

    const onScroll = () => {
      const position = track.scrollLeft / track.clientWidth;
      room?.setStop(position);
      if (Math.round(position) !== current) setStop(current = Math.round(position));
    };
    const endSwipe = () => {
      if (!swipe.done) release(swipe.from, swipe.distance);
      swipe = null;
    };
    const onSwipe = (e) => {
      e.preventDefault();
      // A trackpad keeps sending movement after the fingers lift, ever slower.
      // Only turning around or clearly speeding up again starts another swipe.
      if (swipe) {
        const speed = Math.abs(e.deltaX) / Math.max(e.timeStamp - swipe.time, 4);
        swipe.speed = swipe.speed * 0.6 + speed * 0.4;
        swipe.time = e.timeStamp;
        const turned = Math.abs(e.deltaX) > 4 && Math.sign(e.deltaX) !== Math.sign(swipe.distance);
        if (swipe.done && (turned || swipe.speed > swipe.slowest * 2 + 0.5)) {
          clearTimeout(swipe.timer);
          swipe = null;
        } else {
          swipe.slowest = swipe.done ? Math.min(swipe.slowest, swipe.speed) : swipe.speed;
        }
      }
      swipe ??= { from: Math.round(track.scrollLeft / track.clientWidth), distance: 0, speed: 0, slowest: 0, time: e.timeStamp };
      if (!swipe.done) {
        swipe.distance += e.deltaX * Math.max(track.clientWidth / 960, 1); // Wide screens don't need longer swipes
        pull(swipe.from, swipe.distance);
        if (Math.abs(swipe.distance) >= track.clientWidth) {
          swipe.done = true;
          release(swipe.from, swipe.distance);
        }
      }
      clearTimeout(swipe.timer);
      swipe.timer = setTimeout(endSwipe, 110);
    };
    const onWheel = (e) => {
      if (e.target.closest('dialog')) return;
      if (!e.ctrlKey && !e.shiftKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        onSwipe(e);
        return;
      }
      const turn = e.deltaY || e.deltaX; // Shift turns the wheel sideways
      const page = track.children[current];
      if (e.ctrlKey || !turn || page.scrollHeight > page.clientHeight + 1) return;
      e.preventDefault();
      const now = performance.now();
      if ((now > quiet || now > locked + 500) && now > locked) {
        goTo(current + Math.sign(turn));
        locked = now + 420;
      }
      quiet = now + 140;
    };
    const onKey = (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      goTo(around(current + step));
    };
    const onResize = () => track.scrollTo({ left: current * track.clientWidth, behavior: 'instant' });

    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(swipe?.timer);
      clearTimeout(gliding.current);
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [room, goTo, around, pull, release]);

  // A mouse or finger drags the room along
  const onPointerDown = (e) => {
    if (!e.isPrimary) return;
    drag.current = null;
    const mouse = e.pointerType === 'mouse';
    if (e.button !== 0 || e.target.closest(mouse ? 'a, button, dialog' : 'dialog')) return;
    const track = trackRef.current;
    drag.current = { x: e.clientX, y: e.clientY, from: Math.round(track.scrollLeft / track.clientWidth), distance: 0, speed: 0, time: e.timeStamp, moved: false };
  };
  const onPointerMove = (e) => {
    const track = trackRef.current;
    const swipe = drag.current;
    if (swipe && !swipe.ended && e.buttons && e.isPrimary) {
      const distance = swipe.x - e.clientX;
      if (!swipe.moved && Math.abs(distance) > DRAG && Math.abs(distance) > Math.abs(e.clientY - swipe.y)) {
        swipe.moved = true;
        track.setPointerCapture(e.pointerId);
      }
      if (swipe.moved) {
        const speed = (distance - swipe.distance) / Math.max(e.timeStamp - swipe.time, 1);
        Object.assign(swipe, { distance, speed: swipe.speed * 0.4 + speed * 0.6, time: e.timeStamp });
        pull(swipe.from, distance);
      }
    } else if (e.pointerType === 'mouse') {
      const path = e.target.closest('a, button, dialog') ? null : room?.pick(e.clientX, e.clientY);
      room?.hover(path ?? null);
      track.style.cursor = path ? 'pointer' : '';
    }
  };
  const endDrag = (e) => {
    const swipe = drag.current;
    if (!swipe?.moved || swipe.ended || !e.isPrimary) return;
    swipe.ended = true;
    const paused = e.timeStamp - swipe.time > 80; // Held still before letting go
    release(swipe.from, e.type === 'pointercancel' ? 0 : swipe.distance, paused ? 0 : swipe.speed);
  };
  // Letting go of a drag on top of a button doesn't press it
  const onClickCapture = (e) => {
    if (!drag.current?.moved || !e.detail) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onClick = (e) => {
    if (e.target.closest('a, button, dialog')) return;
    const path = room?.pick(e.clientX, e.clientY);
    if (!path) return;
    play('press');
    if (path.startsWith('room:')) {
      goToRoom(Number(path.slice(5)));
      return;
    }
    navigate(path, { state: { from: pathname } });
  };

  return (
    <>
      <div
        className="track"
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => room?.hover(null)}
        onClickCapture={onClickCapture}
        onClick={onClick}
      >
        <section className="stop overview">
          <h1>Procrastination Pastimes</h1>
          <h2 className="visually-hidden">{title}</h2>
          {games.some(({ slug }) => slug === 'anderson') && <Featured />}
          <div className="daily"><Streak />{games.some(({ slug }) => slug === 'solitaire') && <FlowLink to="/solitaire?daily=1" className="button gold">Today&apos;s Solitaire deal</FlowLink>}</div>
          <LegalLinks />
        </section>
        {games.map((game) => (
          <section className={`stop ${game.slug}`} key={game.slug}>
            <div className="stop-text">
              <h2>{game.name}</h2>
              <p>{game.blurb}</p>
              <div className="stop-buttons">
                <FlowLink to={game.path} className="button">Play {game.name}</FlowLink>
                <Rules game={game.slug} title={game.name} />
              </div>
              {!game.friendsOnly && <div className="stop-scores">
                <h3>Most wins</h3>
                <GameScores game={game} leaders={leaders} />
                {game.seats && <p className="muted">Only solo wins count.</p>}
              </div>}
            </div>
          </section>
        ))}
      </div>
      <div className="stops" role="group" aria-label="Walk through the arcade">
        <button className="button quiet step" aria-label="Previous" onClick={() => goTo(around(stop - 1))}><Arrow /></button>
        {stops.map(({ name, short, slug, path, topper }, i) => (
          <button
            key={name}
            className={`tile ${slug ?? ''}`}
            aria-label={name}
            aria-current={i === stop || undefined}
            onClick={() => goTo(i)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && room?.hover(path ?? null, true)}
            onPointerLeave={() => room?.hover(null)}
          >
            <PixelArt name={topper} /><span>{short ?? name}</span>
          </button>
        ))}
        <button className="button quiet step next" aria-label="Next" onClick={() => goTo(around(stop + 1))}><Arrow /></button>
      </div>
    </>
  );
};

const Arrow = () => (
  <svg viewBox="0 0 7 9" width="14" height="18" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M4 0h2v2h-2zM2 2h2v2h-2zM0 4h2v1h-2zM2 5h2v2h-2zM4 7h2v2h-2z" />
  </svg>
);

export default ArcadeTour;

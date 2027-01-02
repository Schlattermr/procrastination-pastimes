import { memo, useEffect, useRef, useState } from 'react';
import { isCalm } from '../../settings';

// The same limits as in ScribbleGossipGame.cs
export const WIDTH = 1000;
export const HEIGHT = 750;
const MAX_STROKES = 400;
const MAX_POINTS = 6000;
const INKS = [
  ['White', '#ffffff'], ['Black', '#1b1726'], ['Gray', '#8b8f9c'], ['Red', '#d92b2b'], ['Orange', '#ef7d1a'], ['Yellow', '#f6c619'],
  ['Green', '#2e9e4f'], ['Blue', '#2468d6'], ['Purple', '#8440c4'], ['Pink', '#ef76ad'], ['Brown', '#85502b'],
];
const PENS = [['Thin', 8], ['Medium', 20], ['Thick', 52]];
const REPLAY_MS = 1800;
const SPACING = 5; // Closer points than this don't change what a line looks like

const Line = memo(function Line({ stroke: { color, size, points }, count = points.length }) {
  let path = `M${points[0]} ${points[1]}l0 0`;
  for (let i = 2; i < count; i += 2) path += `L${points[i]} ${points[i + 1]}`;
  return <path d={path} stroke={INKS[color][1]} strokeWidth={PENS[size][1]} />;
});

const Paper = ({ children, className = '', ref, ...rest }) => (
  <svg className={`paper ${className}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none" strokeLinecap="round" strokeLinejoin="round" ref={ref} {...rest}>{children}</svg>
);

const sizeOf = (strokes) => strokes.reduce((sum, { points }) => sum + points.length / 2, 0);

// A finished drawing. With replay, it's drawn again line by line.
export const Drawing = ({ strokes, label, replay }) => {
  const total = sizeOf(strokes);
  const [progress, setProgress] = useState(() => (replay && !isCalm() ? 0 : 1));

  useEffect(() => {
    if (!replay || isCalm()) return undefined;
    let frame;
    let start;
    const step = (now) => {
      start ??= now;
      setProgress(Math.min((now - start) / REPLAY_MS, 1));
      if (now - start < REPLAY_MS) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [replay]);

  const starts = strokes.map((_, i) => sizeOf(strokes.slice(0, i)));
  const visible = progress * total;
  return (
    <Paper role="img" aria-label={label}>
      {strokes.map((stroke, i) => (starts[i] < visible || progress === 1) && (
        <Line key={i} stroke={stroke} count={Math.min(stroke.points.length, Math.ceil(visible - starts[i]) * 2)} />
      ))}
    </Paper>
  );
};

// A sheet of paper to draw on with a mouse, finger or pen
export const Pad = ({ strokes, onChange }) => {
  const [ink, setInk] = useState(1);
  const [pen, setPen] = useState(1);
  const [current, setCurrent] = useState(null);
  const drawing = useRef(null); // The line being drawn. Several moves can come in between two renders.
  const paper = useRef(null);
  const room = MAX_POINTS - sizeOf(strokes);
  const isFull = room <= 0 || strokes.length >= MAX_STROKES;

  const pointOf = ({ clientX, clientY }) => {
    const { left, top, width, height } = paper.current.getBoundingClientRect();
    const place = (value, size, most) => Math.min(Math.max(Math.round((value / (size || 1)) * most), 0), most);
    return [place(clientX - left, width, WIDTH), place(clientY - top, height, HEIGHT)];
  };
  const start = (e) => {
    if (isFull || drawing.current || e.button > 0) return;
    e.preventDefault();
    paper.current.setPointerCapture?.(e.pointerId);
    drawing.current = { id: e.pointerId, color: ink, size: pen, points: pointOf(e) };
    setCurrent({ ...drawing.current });
  };
  const move = (e) => {
    const line = drawing.current;
    if (line?.id !== e.pointerId) return;
    const moves = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const one of moves.length ? moves : [e]) {
      const [x, y] = pointOf(one);
      const { points } = line;
      if (points.length / 2 < room && Math.hypot(x - points.at(-2), y - points.at(-1)) >= SPACING) line.points = [...points, x, y];
    }
    setCurrent({ ...line });
  };
  const end = (e) => {
    const line = drawing.current;
    if (line?.id !== e.pointerId) return;
    drawing.current = null;
    setCurrent(null);
    onChange([...strokes, { color: line.color, size: line.size, points: line.points }]);
  };

  return (
    <div className="pad">
      <Paper className="blank" ref={paper} role="img" aria-label="Your drawing" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        {strokes.map((stroke, i) => <Line key={i} stroke={stroke} />)}
        {current && <Line stroke={current} />}
      </Paper>
      <div className="pad-tools">
        <div className="inks" role="group" aria-label="Color">
          {INKS.map(([name, color], i) => (
            <button key={name} type="button" className="ink" style={{ background: color }} aria-label={i ? name : 'White, to erase'} title={i ? name : 'Eraser'} aria-pressed={i === ink} onClick={() => setInk(i)} />
          ))}
        </div>
        <div className="pens" role="group" aria-label="Pen">
          {PENS.map(([name, size], i) => (
            <button key={name} type="button" className="pen" aria-label={name} aria-pressed={i === pen} onClick={() => setPen(i)}><i style={{ width: 4 + size / 2.4, height: 4 + size / 2.4 }} /></button>
          ))}
        </div>
      </div>
      {isFull && <p className="muted">The page is full. Undo something to draw more.</p>}
    </div>
  );
};

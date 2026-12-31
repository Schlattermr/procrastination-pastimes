import { useLayoutEffect, useRef } from 'react';

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
let dropped = false;

// A card dropped by hand is already where it belongs, so it shouldn't fly there again
export const setDropped = (value) => { dropped = value; };

// Dealt cards fly in from behind the marquee, face down, and turn over on the way
const fromDealer = (place, root, faceUp) =>
  `perspective(900px) translate3d(${root.clientWidth / 2 - place.x}px, ${-place.y}px, 120px) rotateZ(-50deg) rotateY(${faceUp ? 180 : 0}deg)`;

// Position inside root, ignoring any animation that's still running
const positionOf = (element, root) => {
  let [x, y] = [0, 0];
  for (let node = element; node && node !== root; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
};

// Makes cards inside the element glide when they change place, turn over when revealed, and slide in when dealt.
export function useCardFlow() {
  const rootRef = useRef(null);
  const last = useRef({ places: new Map(), backs: new Set(), ids: new Map() });

  useLayoutEffect(() => {
    const root = rootRef.current;
    const cards = [...root.querySelectorAll('.card')];
    const now = { places: new Map(), backs: new Set(), ids: new Map() };
    const { places, backs, ids } = last.current;
    const canAnimate = Boolean(root.animate);
    const gentle = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let dealt = 0;
    let moved = false;

    // Frames only say where a card starts. It ends however the page shows it, which may be dimmed.
    const animate = (card, start, duration, delay = 0) =>
      canAnimate && card.animate([{ ...(gentle ? { opacity: 0 } : start), offset: 0 }], { duration, delay, easing: EASE_OUT, fill: 'backwards' });
    // On its way a card is lifted off the table and leans into the turn
    const glide = (card, x, y) => {
      const lean = Math.max(-14, Math.min(14, -x / 14));
      card.animate?.([
        { transform: `perspective(900px) translate3d(${x}px, ${y}px, 0)`, zIndex: 20, easing: 'ease-in' },
        { transform: `perspective(900px) translate3d(${x * 0.62}px, ${y * 0.62}px, 90px) rotateY(${lean}deg) rotateZ(${lean / 3}deg)`, zIndex: 20, offset: 0.35, easing: EASE_OUT },
        { zIndex: 20 },
      ], { duration: 380 });
    };
    // Hidden until its turn. Not with opacity: that flattens a card, which then shows its face through its back.
    const deal = (card, from) => {
      const delay = Math.min(dealt++ * 40, 560);
      if (gentle) animate(card, {}, 200, delay);
      else card.animate?.([{ visibility: 'hidden', transform: from }, { visibility: 'visible', transform: from, offset: 0.01, easing: EASE_OUT }, {}], { duration: 460, delay, fill: 'backwards' });
    };

    for (const card of cards) {
      let id = card.dataset.card;
      if (!id) {
        now.backs.add(card);
        now.ids.set(card, null);
        if (!ids.has(card)) deal(card, fromDealer(positionOf(card, root), root, false));
        else if (ids.get(card)) animate(card, { transform: 'perspective(700px) translateZ(70px) rotateY(180deg)', zIndex: 20 }, 420); // Turned back over
        continue;
      }
      if (now.places.has(id)) id += '-second'; // There are two jokers
      const place = positionOf(card, root);
      now.places.set(id, place);
      now.ids.set(card, id);

      const before = places.get(id);
      if (before) {
        const [x, y] = [before.x - place.x, before.y - place.y];
        // The same element with the same card only shifted because the page did
        if (Math.abs(x) + Math.abs(y) < 2 || ids.get(card) === id) continue;
        moved = true;
        if (!dropped && !gentle) {
          glide(card, x, y);
        }
      } else if (backs.has(card)) {
        animate(card, { transform: 'perspective(700px) translateZ(70px) rotateY(180deg)', zIndex: 20 }, 420);
      } else if (card.dataset.enter !== 'none') {
        if (card.dataset.enter === 'left') animate(card, { transform: 'perspective(700px) translate3d(-115%, 0, 60px) rotateY(-180deg)', zIndex: 20 }, 420);
        else deal(card, fromDealer(place, root, true));
      }
    }
    if (moved) dropped = false;
    last.current = now;
  });

  return rootRef;
}

import { useLayoutEffect, useRef } from 'react';

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
let dropped = false;

// A card dropped by hand is already where it belongs, so it shouldn't fly there again
export const setDropped = (value) => { dropped = value; };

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
    const deal = (card, from) => animate(card, { opacity: 0, transform: from }, 220, Math.min(dealt++ * 35, 420));

    for (const card of cards) {
      let id = card.dataset.card;
      if (!id) {
        now.backs.add(card);
        now.ids.set(card, null);
        if (!ids.has(card)) deal(card, 'translateY(-40px)');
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
          animate(card, { transform: `translate(${x}px, ${y}px)`, zIndex: 20 }, 240);
        }
      } else if (backs.has(card)) {
        animate(card, { transform: 'rotateY(90deg)' }, 180);
      } else if (card.dataset.enter !== 'none') {
        deal(card, card.dataset.enter === 'left' ? 'translateX(-110%)' : 'translateY(-40px)');
      }
    }
    if (moved) dropped = false;
    last.current = now;
  });

  return rootRef;
}

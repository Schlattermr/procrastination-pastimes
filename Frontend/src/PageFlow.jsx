import { useCallback, useLayoutEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';

import { useArcade } from './arcade/Arcade';

let arrived = null; // Tells the browser that the next page is on screen

// Put once inside the router. Finishes the zoom between a cabinet on the floor and its game.
export const PageFlow = () => {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    arrived?.();
    arrived = null;
  }, [pathname]);
  return null;
};

const useFlow = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { is3D } = useArcade();

  return useCallback((e, to) => {
    const newTab = e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
    if (newTab || to === pathname || (!is3D && !document.startViewTransition)) return;
    e.preventDefault();
    if (is3D) { // The camera flies there instead
      navigate(to, { state: { from: pathname } });
      return;
    }

    // Only the cabinet being used may zoom
    document.querySelectorAll('.cabinet').forEach((cabinet) => cabinet.classList.toggle('zooms', cabinet.dataset.path === to));
    const transition = document.startViewTransition(() => new Promise((resolve) => {
      arrived = resolve;
      setTimeout(resolve, 500);
      navigate(to, { state: { from: pathname } });
    }));
    transition.ready.catch(() => {}); // Skipped, for example by another click
  }, [navigate, pathname, is3D]);
};

export const FlowLink = ({ to, nav = false, ...props }) => {
  const flow = useFlow();
  const { pathname } = useLocation();
  const Element = nav ? NavLink : Link;
  return <Element to={to} state={{ from: pathname }} onClick={(e) => flow(e, to)} {...props} />;
};

import { useEffect } from 'react';
import { play } from '../sound';
import { useCardFlow } from '../useCardFlow';

// The machine a game is played on: its name in lights, a screen, and a control panel for the player's moves.
// outcome is 'win' or 'lose' once the game is over.
const Cabinet = ({ game, title, options, controls, rules, outcome, children }) => {
  const flowRef = useCardFlow();

  useEffect(() => {
    if (outcome) play(outcome);
  }, [outcome]);

  return (
    <div className={`machine ${game} ${outcome ?? ''}`} ref={flowRef}>
      <header className="marquee">
        <h1>{title}</h1>
        {options && <div className="options">{options}</div>}
      </header>
      <div className="bezel"><div className="screen">{children}</div></div>
      {controls && <div className="deck">{controls}</div>}
      <div className="machine-body">{rules}</div>
    </div>
  );
};

export default Cabinet;

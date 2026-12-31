import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { play } from '../../audio/sound';
import { useCardFlow } from '../../hooks/useCardFlow';
import Rules from './Rules';

// The machine a game is played on: its name in lights, a screen, and a control panel for the player's moves.
// facts go to the game's rules card, and extras are shown on the front of the machine.
// outcome is 'win' or 'lose' once the game is over.
const Cabinet = ({ game, title, options, controls, facts, extras, outcome, children }) => {
  const flowRef = useCardFlow();

  useEffect(() => {
    if (outcome) play(outcome);
  }, [outcome]);

  return (
    <div className={`machine ${game} ${outcome ?? ''}`} ref={flowRef}>
      <header className="marquee">
        <h1>{title}</h1>
        <div className="options"><Rules game={game} title={title} facts={facts} />{options}</div>
      </header>
      <div className="bezel"><div className="screen">{children}</div></div>
      {controls && <div className="deck">{controls}</div>}
      {outcome === 'win' && createPortal(<CardShower game={game} />, document.body)}
      <div className="machine-body">{extras}</div>
    </div>
  );
};

// Cards tumble out of the machine after a win. The numbers only have to look random.
const CardShower = ({ game }) => (
  <div className={`shower ${game}`} aria-hidden="true">
    {Array.from({ length: 26 }, (_, i) => (
      <i
        key={i}
        style={{
          '--x': `${(i * 37) % 100}vw`, '--drift': `${((i * 53) % 40) - 20}vw`, '--spin': `${360 + ((i * 97) % 540)}deg`,
          '--axis': `${(i % 3) - 1}, 1, ${(i % 5) / 5}`, animationDelay: `${(i * 71) % 900}ms`,
        }}
      />
    ))}
  </div>
);

export default Cabinet;

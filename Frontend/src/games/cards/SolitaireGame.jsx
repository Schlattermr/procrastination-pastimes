import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useGame } from '../../hooks/useGame';
import { play } from '../../audio/sound';
import { setDropped } from '../../hooks/useCardFlow';
import Cabinet from '../shared/Cabinet';
import PixelArt from '../../components/PixelArt';
import PlayingCard, { cardName, SUITS } from './PlayingCard';
import { DailyScores, Earned } from '../../pages/RecordPage';

const SolitaireGame = () => {
  const daily = useSearchParams()[0].has('daily');
  return <Klondike key={daily} daily={daily} />;
};

const Klondike = ({ daily }) => {
  const { game, error, newGame, act } = useGame('solitaire', daily ? 'daily' : undefined);
  const [selected, setSelected] = useState(null); // { from, cardIndex }
  const [message, setMessage] = useState('');
  const [lastAction, setLastAction] = useState(null);

  if (!game) return <Cabinet game="solitaire" title="Solitaire"><p className="status" role="status">{error || 'Dealing…'}</p></Cabinet>;

  const run = async (action, body) => {
    setSelected(null);
    setMessage('');
    setLastAction(action);
    return act(action, body);
  };

  const move = async (source, to) => {
    const result = await run('move', { ...source, to });
    if (result === false) {
      setMessage("That card can't go there.");
      setDropped(false);
      play('bad');
    }
    return result;
  };

  // First click picks a card up, second click puts it down
  const clickPile = async (pile, cardIndex, canPickUp) => {
    const here = { from: pile, cardIndex };
    if (selected?.from === pile) {
      setSelected(selected.cardIndex === cardIndex || !canPickUp ? null : here);
    } else if (selected && pile !== 'discard') {
      await move(selected, pile);
    } else {
      setSelected(canPickUp ? here : null);
    }
  };

  const isSelected = (pile, cardIndex) =>
    selected?.from === pile && cardIndex >= selected.cardIndex ? 'selected' : '';

  const source = (pile, cardIndex) => ({
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.setData('text/plain', JSON.stringify({ from: pile, cardIndex }));
      e.dataTransfer.effectAllowed = 'move';
      setSelected({ from: pile, cardIndex });
    },
    onDragEnd: () => setSelected(null),
  });

  const target = (pile) => ({
    onDragOver: (e) => e.preventDefault(),
    onDrop: (e) => {
      e.preventDefault();
      if (selected && selected.from !== pile) {
        setDropped(true);
        move(selected, pile);
      }
    },
  });

  const toFoundation = (pile, cardIndex) => () => move({ from: pile, cardIndex }, null);

  const startOver = async () => {
    setSelected(null);
    setMessage('');
    await newGame();
  };

  return (
    <Cabinet
      game="solitaire"
      title="Solitaire"
      outcome={game.won ? 'win' : null}
      options={<button className="button quiet" onClick={startOver}>{daily ? 'Start over' : 'New game'}</button>}
      controls={
        <div className="buttons">
          <button className="button" disabled={game.stockCount + game.discardCount === 0 || game.won} onClick={() => run('draw')}>Draw</button>
          <button className="button quiet" disabled={!game.canUndo} onClick={() => run('undo')}>Undo</button>
          {daily
            ? <Link className="button quiet" to="/solitaire">Random deal</Link>
            : <Link className="button quiet" to="/solitaire?daily=1">Daily deal</Link>}
          {game.canFinish && <button className="button gold" onClick={() => run('finish')}>Finish</button>}
        </div>
      }
    >
      <p className="hud">{daily && <span>Daily deal</span>}<span>Moves: {game.moves}</span><span>Stock: {game.stockCount}</span></p>
      <p className="status" role="status">
        {error || message || 'Drag cards, or click one and then where it goes. Double-click sends a card up.'}
      </p>

      {game.won && (
        <div className="panel result" role="alert">
          <h2>You won in {game.moves} moves!</h2>
          <Earned won />
          {daily && <DailyScores />}
          <button className="button" onClick={startOver}>{daily ? 'Try for fewer moves' : 'Deal again'}</button>
        </div>
      )}

      <div className="solitaire-row">
        {game.stockCount > 0 ? (
          <PlayingCard card={null} onClick={() => run('draw')} label={`Draw a card, ${game.stockCount} left`} />
        ) : (
          <button className="slot" onClick={() => run('draw')} disabled={game.discardCount === 0} aria-label="Turn the discard pile over">Turn over</button>
        )}
        {game.discard ? (
          <PlayingCard
            card={game.discard}
            data-enter={lastAction === 'draw' ? 'left' : 'none'}
            className={isSelected('discard', game.discardCount - 1)}
            onClick={() => clickPile('discard', game.discardCount - 1, true)}
            onDoubleClick={toFoundation('discard', game.discardCount - 1)}
            {...source('discard', game.discardCount - 1)}
          />
        ) : (
          <div className="slot" />
        )}
        <div className="gap" />
        {game.foundations.map(({ card, count }, suit) => {
          const pile = `foundation${suit}`;
          return (
            <div key={pile} {...target(pile)}>
              {card ? (
                <PlayingCard
                  card={card}
                  label={`Foundation, ${cardName(card)}`}
                  className={isSelected(pile, count - 1)}
                  onClick={() => clickPile(pile, count - 1, true)}
                  {...source(pile, count - 1)}
                />
              ) : (
                <button className="slot" aria-label={`Empty foundation, ${SUITS[suit]}`} onClick={() => clickPile(pile, 0, false)}>
                  <PixelArt name={SUITS[suit]} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="solitaire-row">
        {game.tableau.map((cards, column) => {
          const pile = `tableau${column}`;
          return (
            <div className="column" key={pile} {...target(pile)}>
              {cards.length === 0 && (
                <button className="slot" aria-label={`Empty column ${column + 1}`} onClick={() => clickPile(pile, 0, false)} />
              )}
              {cards.map((card, i) =>
                card ? (
                  <PlayingCard
                    key={i}
                    card={card}
                    className={isSelected(pile, i)}
                    onClick={() => clickPile(pile, i, true)}
                    onDoubleClick={toFoundation(pile, i)}
                    {...source(pile, i)}
                  />
                ) : (
                  <PlayingCard key={i} card={null} />
                )
              )}
            </div>
          );
        })}
      </div>
    </Cabinet>
  );
};

export default SolitaireGame;

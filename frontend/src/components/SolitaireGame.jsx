import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGame } from '../useGame';
import { useUser } from '../UserContext';
import PlayingCard, { cardName } from './PlayingCard';

const SUIT_SYMBOLS = ['♣\uFE0E', '♦\uFE0E', '♥\uFE0E', '♠\uFE0E'];

const SolitaireGame = () => {
  const { game, error, newGame, act } = useGame('solitaire');
  const { username } = useUser();
  const [selected, setSelected] = useState(null); // { from, cardIndex }
  const [message, setMessage] = useState('');

  if (!game) return <p className="status" role="status">{error || 'Dealing...'}</p>;

  const run = async (action, body) => {
    setSelected(null);
    setMessage('');
    return act(action, body);
  };

  const move = async (source, to) => {
    const result = await run('move', { ...source, to });
    if (!result) setMessage("That card can't go there.");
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
      if (selected && selected.from !== pile) move(selected, pile);
    },
  });

  const toFoundation = (pile, cardIndex) => () => move({ from: pile, cardIndex }, null);

  const startOver = async () => {
    setSelected(null);
    setMessage('');
    await newGame();
  };

  return (
    <div className="solitaire">
      <div className="toolbar">
        <h1>Solitaire</h1>
        <span>Moves: {game.moves}</span>
        <button className="button quiet" disabled={!game.canUndo} onClick={() => run('undo')}>Undo</button>
        {game.canFinish && <button className="button" onClick={() => run('finish')}>Finish</button>}
        <button className="button quiet" onClick={startOver}>New game</button>
      </div>
      <p className="status" role="status">
        {error || message || 'Drag cards, or click one and then where it goes. Double-click sends a card up.'}
      </p>

      {game.won && (
        <div className="panel result" role="alert">
          <h2>You won in {game.moves} moves!</h2>
          {!username && <p><Link to="/login">Log in</Link> before your next win to get on the leaderboard.</p>}
          <button className="button" onClick={startOver}>Deal again</button>
        </div>
      )}

      <div className="solitaire-row">
        {game.stockCount > 0 ? (
          <PlayingCard card={null} onClick={() => run('draw')} label={`Draw a card, ${game.stockCount} left`} />
        ) : (
          <button className="slot" onClick={() => run('draw')} disabled={game.discardCount === 0} aria-label="Turn the discard pile over">↻</button>
        )}
        {game.discard ? (
          <PlayingCard
            card={game.discard}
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
                <button className="slot" aria-label={`Empty foundation ${SUIT_SYMBOLS[suit]}`} onClick={() => clickPile(pile, 0, false)}>
                  {SUIT_SYMBOLS[suit]}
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
    </div>
  );
};

export default SolitaireGame;

import { useState } from 'react';
import Cabinet from '../shared/Cabinet';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';
import Domino, { dominoName, dominoText } from './Domino';

const MexicanTrainTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [chosenIndex, setChosenIndex] = useState(null);
  const [sending, setSending] = useState(false);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next when a round is over
  const mexican = players.length;
  const trainOf = (train) => (train === mexican ? 'the Mexican train' : train === you ? 'your train' : `${nameOf(train)}’s train`);
  const yourTurn = game.turn === you;
  const canPlay = yourTurn && game.hand.some(({ trains }) => trains.length > 0);
  const chosen = yourTurn ? game.hand[chosenIndex] : null;

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    await act(action, body);
    setChosenIndex(null);
    setSending(false);
  };
  const choose = (i) => {
    const { trains } = game.hand[i];
    if (!yourTurn || trains.length === 0) return;
    if (trains.length === 1) send('play', { handIndex: i, train: trains[0] });
    else setChosenIndex(i === chosenIndex ? null : i);
  };

  let status = `Waiting for ${nameOf(game.turn)}…`;
  if (yourTurn && chosen) status = 'Choose a train for it.';
  else if (yourTurn && game.openDouble !== null) status = `${canPlay ? 'Cover' : 'You can’t cover'} the double on ${trainOf(game.openDouble)}.`;
  else if (yourTurn) status = canPlay ? 'Your turn. Play a tile on a train.' : 'Nothing fits.';
  if (yourTurn && !canPlay) status += game.boneyard > 0 ? ' Draw a tile.' : ' There is nothing left to draw.';
  if (game.roundOver) {
    const { winner } = game.lastRound;
    status = winner === null ? 'Nobody can play any more.' : `${nameOf(winner)} ${winner === you ? 'are' : 'is'} out of tiles!`;
  }

  const news = (last) => {
    if (!last) return '';
    if (last.stuck) return last.played.length ? `Played ${last.played.map(dominoText).join(', ')}, then got stuck` : 'Got stuck';
    return `${last.drew ? 'Drew and played' : 'Played'} ${last.played.map(dominoText).join(', ')}`;
  };
  const { outcome, title } = outcomeOf(room, nameOf);
  const rows = [you, ...[...players.keys()].filter((seat) => seat !== you), mexican];

  return (
    <Cabinet
      game="mexicantrain"
      title="Mexican Train"
      outcome={over ? outcome : null}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={!game.roundOver && (
        <>
          {yourTurn && !canPlay && <div className="buttons"><button className="button" disabled={sending} onClick={() => send('draw')}>{game.boneyard > 0 ? 'Draw' : 'Pass'}</button></div>}
          <div className={`domino-hand ${yourTurn ? '' : 'waiting'}`} role="group" aria-label="Your tiles">
            {game.hand.map(({ tile, trains }, i) => (
              <Domino
                key={dominoName(tile)}
                tile={tile}
                className={`${yourTurn && trains.length === 0 ? 'unfit' : ''} ${i === chosenIndex ? 'selected' : ''}`}
                onClick={() => choose(i)}
                aria-disabled={!yourTurn || trains.length === 0}
                aria-pressed={i === chosenIndex}
              />
            ))}
          </div>
        </>
      )}
    >
      <p className="hud"><span>Round {game.round} of {game.rounds}</span><span>To draw: {game.boneyard}</span></p>
      <p className="status" role="status">{error || status}</p>
      {over && <RoomResult room={room} title={title} won={outcome === 'win'} act={act} />}
      {game.roundOver && !over && (
        <div className="buttons round-next"><button className="button" disabled={sending} onClick={() => send('next', { afterRound: game.round })}>Next round</button></div>
      )}
      <ul className="trains">
        {rows.map((train) => {
          const { tiles, end, open } = game.trains[train];
          const seat = game.seats[train];
          const fits = chosen?.trains.includes(train);
          return (
            <li key={train} className={`train ${game.turn === train ? 'turn' : ''} ${open ? 'open' : ''} ${train === mexican ? 'mexican' : ''}`}>
              <span className="train-owner">
                <strong className="seat-name">{seat ? nameOf(train) : 'Mexican train'}</strong>
                {seat && <span className="muted">{seat.tiles} {seat.tiles === 1 ? 'tile' : 'tiles'}, {seat.total} points{game.roundOver && ` (+${game.lastRound.pips[train]})`}</span>}
                <span className="muted train-news">{seat ? (players[train].away ? 'Away: computer is playing' : news(seat.last)) : 'For everyone'}</span>
              </span>
              <span className="track-tiles">
                <span className="rails">
                  {tiles.length === 0 && <Domino tile={[game.engine, game.engine]} className="engine" label={`Engine ${game.engine}-${game.engine}`} />}
                  {tiles.map((tile, i) => <Domino key={i} tile={tile} flat={tile[0] !== tile[1]} />)}
                </span>
              </span>
              <span className="train-end">
                {fits
                  ? <button type="button" className="button gold" onClick={() => send('play', { handIndex: chosenIndex, train })} aria-label={`Play on ${trainOf(train)}`}>Here</button>
                  : <><span className="needs" aria-label={`Needs a ${end}`}>{end}</span>{seat && open && <span className="open-flag">Open</span>}</>}
              </span>
            </li>
          );
        })}
      </ul>
    </Cabinet>
  );
};

const MexicanTrainGame = () => <RoomGame name="mexicantrain" title="Mexican Train" Table={MexicanTrainTable} />;
export default MexicanTrainGame;

import { useEffect, useState } from 'react';
import Cabinet from '../shared/Cabinet';
import RoomGame, { outcomeOf, RoomResult } from '../shared/RoomGame';
import Domino, { dominoName, dominoText } from './Domino';
import { layOut } from './layout';

const WAYS = { Left: 'on the left', Right: 'on the right', Up: 'at the top', Down: 'at the bottom' };

const useNarrow = () => {
  const [narrow, setNarrow] = useState(() => window.innerWidth <= 640);
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth <= 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return narrow;
};

const Board = ({ game, fourWays, chosen, onPlay }) => {
  const narrow = useNarrow();
  const { tiles, ghosts, left, top, width, height } = layOut(game, { narrow, fourWays, extra: chosen?.tile, ends: chosen?.ends });
  const at = ({ x, y, w, h }) => ({ '--x': x - left, '--y': y - top, '--w': w, '--h': h });
  return (
    <div className="domino-space">
      <div className="domino-board" style={{ '--across': Math.max(width, narrow ? 12 : 16), '--w': width, '--h': height }}>
        {tiles.map((one) => <Domino key={one.key} tile={one.tile} flat={one.w > one.h} style={at(one)} />)}
        {Object.entries(ghosts).map(([end, one]) => (
          <Domino key={end} tile={one.tile} flat={one.w > one.h} className="ghost" style={at(one)} label={`Play ${WAYS[end]}`} onClick={() => onPlay(end)} />
        ))}
      </div>
    </div>
  );
};

const seatNews = (last) => {
  if (!last) return '';
  const drew = last.drew > 0 ? `Drew ${last.drew}, ` : '';
  const did = last.played ? `${drew ? 'played' : 'Played'} ${dominoText(last.played)}` : `${drew ? 'passed' : 'Passed'}`;
  return `${drew}${did}${last.points ? ` for ${last.points}` : ''}`;
};

// Dominoes and All Fives only differ in how they score, and in the directions the line grows
const tableOf = (slug, title, fourWays) => {
  const DominoTable = ({ room, act, leave, error }) => {
    const { game, players, you, over } = room;
    const [chosenIndex, setChosenIndex] = useState(null);
    const [sending, setSending] = useState(false);
    const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next when a round is over
    const yourTurn = game.turn === you;
    const canPlay = yourTurn && game.hand.some(({ ends }) => ends.length > 0);
    const chosen = yourTurn ? game.hand[chosenIndex] : null;

    const send = async (action, body) => {
      if (sending) return;
      setSending(true);
      await act(action, body);
      setChosenIndex(null);
      setSending(false);
    };
    const choose = (i) => {
      const { ends } = game.hand[i];
      if (!yourTurn || ends.length === 0) return;
      if (ends.length === 1) send('play', { handIndex: i, end: ends[0] });
      else setChosenIndex(i === chosenIndex ? null : i);
    };

    const { outcome, title: result } = outcomeOf(room, nameOf);
    let status = `Waiting for ${nameOf(game.turn)}…`;
    if (yourTurn && chosen) status = 'Where do you want it?';
    else if (yourTurn && canPlay) status = game.line.length ? 'Your turn. Play a tile that fits.' : 'You start. Play any tile.';
    else if (yourTurn) status = game.boneyard > 0 ? 'Nothing fits. Draw until something does.' : 'Nothing fits, and there is nothing left to draw.';
    const { winner, points, blocked } = game.lastRound ?? {};
    const roundText = game.roundOver && (winner === null
      ? 'Nobody can play, and it’s a tie. Nobody scores.'
      : `${blocked ? 'Nobody can play. ' : ''}${nameOf(winner)} ${winner === you ? 'win' : 'wins'} the round for ${points} points.`);

    return (
      <Cabinet
        game={slug}
        title={title}
        outcome={over ? outcome : null}
        options={<button className="button quiet" onClick={leave}>Leave</button>}
        facts={{ goal: game.goal }}
        controls={!game.roundOver && (
          <>
            {yourTurn && !canPlay && <div className="buttons"><button className="button" disabled={sending} onClick={() => send('draw')}>{game.boneyard > 0 ? 'Draw' : 'Pass'}</button></div>}
            <div className={`domino-hand ${yourTurn ? '' : 'waiting'}`} role="group" aria-label="Your tiles">
              {game.hand.map(({ tile, ends }, i) => (
                <Domino
                  key={dominoName(tile)}
                  tile={tile}
                  className={`${yourTurn && ends.length === 0 ? 'unfit' : ''} ${i === chosenIndex ? 'selected' : ''}`}
                  onClick={() => choose(i)}
                  aria-disabled={!yourTurn || ends.length === 0}
                  aria-pressed={i === chosenIndex}
                />
              ))}
            </div>
          </>
        )}
      >
        <p className="hud"><span>First to {game.goal}</span>{fourWays && game.line.length > 0 && <span>Ends: {game.endTotal}</span>}<span>To draw: {game.boneyard}</span></p>
        <div className="seats four">
          {game.seats.map(({ score, tiles, left, last }, seat) => (
            <section key={seat} className={`seat talks ${game.turn === seat ? 'turn' : ''}`} aria-label={nameOf(seat)}>
              <strong className="seat-name">{nameOf(seat)}</strong>
              <span className="count">{score}</span>
              {left
                ? <span className="leftovers">{left.map((tile) => <Domino key={dominoName(tile)} tile={tile} />)}{left.length === 0 && 'All played'}</span>
                : <><span>{tiles} {tiles === 1 ? 'tile' : 'tiles'}</span><span className="muted">{players[seat].away ? 'Away: computer is playing' : seatNews(last)}</span></>}
            </section>
          ))}
        </div>
        <p className="status" role="status">{error || (game.roundOver ? roundText : status)}</p>
        {over && <RoomResult room={room} title={result} won={outcome === 'win'} act={act} />}
        {game.roundOver && !over && (
          <div className="buttons round-next"><button className="button" disabled={sending} onClick={() => send('next', { afterRound: game.round })}>Next round</button></div>
        )}
        <Board game={game} fourWays={fourWays} chosen={chosen} onPlay={(end) => send('play', { handIndex: chosenIndex, end })} />
      </Cabinet>
    );
  };
  return DominoTable;
};

const DominoesTable = tableOf('dominoes', 'Dominoes', false);
const AllFivesTable = tableOf('allfives', 'All Fives', true);
export const DominoesGame = () => <RoomGame name="dominoes" title="Dominoes" Table={DominoesTable} />;
export const AllFivesGame = () => <RoomGame name="allfives" title="All Fives" Table={AllFivesTable} />;

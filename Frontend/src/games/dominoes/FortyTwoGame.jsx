import { useState } from 'react';
import { useReveal } from '../../hooks/useRoom';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';
import Domino, { dominoName } from './Domino';

const TRUMPS = ['Blanks', 'Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Doubles', 'No trumps'];
const BIDS = [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 84];
const bidName = (bid) => (bid === 84 ? '84 (two marks)' : bid);

const Bidding = ({ highBid, mustBid, sending, onBid }) => {
  const higher = BIDS.filter((bid) => bid > highBid);
  const [chosen, setChosen] = useState(30);
  const bid = Math.max(chosen, higher[0] ?? 0);
  return (
    <div className="buttons bidding">
      {!mustBid && <button className="button quiet" disabled={sending} onClick={() => onBid(0)}>Pass</button>}
      {higher.length > 0 && (
        <>
          <select aria-label="Your bid" value={bid} onChange={(e) => setChosen(Number(e.target.value))}>
            {higher.map((amount) => <option key={amount} value={amount}>{bidName(amount)}</option>)}
          </select>
          <button className="button" disabled={sending} onClick={() => onBid(bid)}>Bid {bid}</button>
        </>
      )}
    </div>
  );
};

const FortyTwoTable = ({ room, act, leave, error }) => {
  const { game, players, you, over } = room;
  const [sending, setSending] = useState(false);
  const revealing = useReveal(game.lastTrick?.number ?? 0);
  const showTrick = revealing || (game.handOver && !game.bidding);
  const finished = over && !revealing;
  const plays = showTrick ? game.lastTrick.plays : game.table;
  const team = you % 2;
  const partner = (you + 2) % 4;
  const nameOf = (seat) => (seat === you ? 'You' : players[seat]?.name); // Nobody is next when a round is over
  const teamOf = (one) => (one === team ? 'Your team' : 'The other team');
  const naming = !game.bidding && game.trump === null;
  const yourTurn = !showTrick && game.turn === you;
  const yourPlay = yourTurn && !game.bidding && !naming;

  const send = async (action, body) => {
    if (sending) return;
    setSending(true);
    await act(action, body);
    setSending(false);
  };

  let status = `Waiting for ${nameOf(game.turn)}…`;
  if (showTrick) {
    const { winner, points } = game.lastTrick;
    status = `${nameOf(winner)} ${winner === you ? 'take' : 'takes'} the trick for ${points} ${points === 1 ? 'point' : 'points'}.`;
  } else if (yourTurn && game.bidding) {
    status = game.mustBid ? 'Everyone passed, so you have to bid.' : 'How many of the 42 points will your team take?';
  } else if (yourTurn && naming) {
    status = 'You won the bidding. Choose the trumps.';
  } else if (yourTurn) {
    status = game.table.length === 0 ? 'You lead.' : `Your turn. Follow ${TRUMPS[game.led].toLowerCase()} if you can.`;
  }
  const last = !revealing && game.lastHand;
  const handText = last && `${nameOf(last.bidder)} bid ${last.bid} and ${last.made ? 'made it' : 'fell short'}. ${teamOf(last.team)} ${last.team === team ? 'get' : 'gets'} ${last.marks === 1 ? 'a mark' : `${last.marks} marks`}.`;
  const won = room.winners.includes(you);
  const outcome = won ? 'win' : 'lose';
  const title = won ? `You and ${players[partner].name} won!` : 'The other team won.';

  return (
    <Cabinet
      game="fortytwo"
      title="42"
      outcome={finished ? outcome : null}
      options={<button className="button quiet" onClick={leave}>Leave</button>}
      controls={!finished && !(game.handOver && !revealing) && (
        <>
          {yourTurn && game.bidding && <Bidding key={game.handNumber} highBid={game.highBid} mustBid={game.mustBid} sending={sending} onBid={(amount) => send('bid', { amount })} />}
          {yourTurn && naming && (
            <div className="buttons trumps">
              {TRUMPS.map((name, trump) => <button key={name} className="button quiet" disabled={sending} onClick={() => send('trump', { trump })}>{name}</button>)}
            </div>
          )}
          <div className={`domino-hand ${yourTurn ? '' : 'waiting'}`} role="group" aria-label="Your tiles">
            {game.hand.map(({ tile, allowed, trump }, i) => (
              <Domino
                key={dominoName(tile)}
                tile={tile}
                className={`${yourPlay && !allowed ? 'unfit' : ''} ${trump ? 'trump' : ''}`}
                label={`${dominoName(tile)}${trump ? ', trump' : ''}`}
                onClick={() => yourPlay && allowed && send('play', { handIndex: i })}
                aria-disabled={!yourPlay || !allowed}
              />
            ))}
          </div>
        </>
      )}
    >
      <div className="hud teams">
        {[team, 1 - team].map((one) => (
          <span key={one}>{one === team ? 'Us' : 'Them'}: {game.marks[one]} {game.marks[one] === 1 ? 'mark' : 'marks'}{!game.bidding && `, ${game.points[one]} pts`}</span>
        ))}
        <span>{game.trump === null ? `First to ${game.goal}` : `Bid ${game.highBid}: ${TRUMPS[game.trump]}`}</span>
      </div>
      <div className="seats four">
        {[you, (you + 1) % 4, partner, (you + 3) % 4].map((seat) => {
          const played = plays.find((play) => play.seat === seat);
          const bid = game.bids[seat];
          return (
            <section key={seat} className={`seat ${!showTrick && game.turn === seat ? 'turn' : ''} ${seat % 2 === team ? 'ours' : ''}`} aria-label={nameOf(seat)}>
              <strong className="seat-name">{nameOf(seat)}</strong>
              <span className="muted">{seat === partner ? 'Partner' : seat === you ? 'Your team' : 'Opponent'}</span>
              {played ? <Domino tile={played.tile} className={showTrick && game.lastTrick.winner === seat ? 'winner' : ''} /> : <span className="domino-slot">{game.bidding && (bid === 0 ? 'Pass' : bid)}</span>}
              <span>{game.bidder === seat ? `Bid ${game.highBid}` : seat === game.dealer ? 'Dealer' : ''}</span>
              {players[seat].away && <span className="muted">Away</span>}
            </section>
          );
        })}
      </div>
      <p className="status" role="status">{error || (last ? handText : status)}</p>
      {finished && <RoomResult room={room} title={title} won={won} act={act} />}
      {last && !over && <div className="buttons round-next"><button className="button" disabled={sending} onClick={() => send('next', { afterRound: game.handNumber })}>Deal next hand</button></div>}
    </Cabinet>
  );
};

const FortyTwoGame = () => <RoomGame name="fortytwo" title="42" Table={FortyTwoTable} />;
export default FortyTwoGame;

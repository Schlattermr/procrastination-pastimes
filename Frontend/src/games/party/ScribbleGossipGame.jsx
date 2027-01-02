import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { play } from '../../audio/sound';
import PixelArt from '../../components/PixelArt';
import { isCalm } from '../../settings';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';
import { Drawing, Pad } from './Drawing';

const NAME = 'scribblegossip';
const RETRY_MS = 1500;
const drawings = new Map(); // Drawings that were already fetched. They never change.

// Drawings are too big to send along with every poll, so each is fetched once. Null while loading.
const useDrawing = ({ code, seatId, game }, book, page) => {
  const key = `${game.id}/${book}/${page}`;
  const [, setLoaded] = useState(null);

  useEffect(() => {
    if (drawings.has(key)) return undefined;
    let gone = false;
    let timer;
    const load = async () => {
      const response = await api(`${NAME}/${code}/${seatId}/drawing/${book}/${page}`).catch(() => null);
      if (response?.ok) drawings.set(key, response.data);
      if (gone) return;
      if (response?.ok) setLoaded(key);
      else timer = setTimeout(load, RETRY_MS);
    };
    load();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [key, code, seatId, book, page]);
  return drawings.get(key) ?? null;
};

const SavedDrawing = ({ room, book, page, label, replay }) => {
  const strokes = useDrawing(room, book, page);
  return strokes ? <Drawing strokes={strokes} label={label} replay={replay} /> : <div className="paper loading" role="status">Unfolding…</div>;
};

// What a player is writing or drawing stays there if they reload the page
const useDraft = (key, empty) => {
  const [draft, setDraft] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('scribble-draft'));
      return saved?.key === key ? saved.draft : empty;
    } catch {
      return empty;
    }
  });
  const change = (next) => {
    setDraft(next);
    sessionStorage.setItem('scribble-draft', JSON.stringify({ key, draft: next }));
  };
  return [draft, change];
};

const Hud = ({ game }) => (
  <p className="hud">
    <span>Page {game.round} of {game.rounds}</span>
    <span className={game.secondsLeft <= 10 ? 'hurry' : ''} role="timer">{Math.floor(game.secondsLeft / 60)}:{String(game.secondsLeft % 60).padStart(2, '0')}</span>
  </p>
);

const PROMPTS = {
  Write: { title: 'Start a rumor', label: 'Write something fun to draw' },
  Guess: { title: 'What is this?', label: 'Write down what you see' },
};

// Something to write or draw. It gets a new key every round.
const Task = ({ room, act, options, error }) => {
  const { game, players } = room;
  const { stage, task, ideas, secondsLeft } = game;
  const isDrawing = stage === 'Draw';
  const [draft, setDraft] = useDraft(`${game.id}/${game.round}`, isDrawing ? [] : '');
  const [idea, setIdea] = useState(0);
  const [sending, setSending] = useState(false);
  const isEmpty = isDrawing ? draft.length === 0 : !draft.trim();

  const handIn = async () => {
    if (isEmpty || sending) return;
    setSending(true);
    await act(isDrawing ? 'draw' : 'write', isDrawing ? { drawing: draft } : { text: draft });
    setSending(false);
  };

  // When the time is up, whatever is there counts. The server waits a few seconds for it.
  const handInLate = useRef(handIn);
  useEffect(() => { handInLate.current = handIn; });
  const isLate = secondsLeft === 0;
  useEffect(() => {
    if (isLate) handInLate.current();
  }, [isLate]);

  const suggest = () => {
    setDraft(ideas[idea]);
    setIdea((idea + 1) % ideas.length);
  };

  const done = <button type={isDrawing ? 'button' : 'submit'} form={isDrawing ? undefined : 'scribble-text'} className="button gold" disabled={isEmpty || sending} onClick={isDrawing ? handIn : undefined}>Done</button>;
  const controls = (
    <div className="buttons">
      {isDrawing && <button type="button" className="button quiet" disabled={isEmpty} onClick={() => setDraft(draft.slice(0, -1))}>Undo</button>}
      {isDrawing && <button type="button" className="button quiet" disabled={isEmpty} onClick={() => setDraft([])}>Clear</button>}
      {ideas && <button type="button" className="button quiet" onClick={suggest}>Give me an idea</button>}
      {done}
    </div>
  );

  return (
    <Cabinet game={NAME} title="Scribble Gossip" options={options} controls={controls}>
      <Hud game={game} />
      <p role="alert" className="error">{error}</p>
      {isDrawing ? (
        <>
          <h2 className="scribble-prompt"><small>Draw this, without letters or numbers</small>{task.content.text}</h2>
          <Pad strokes={draft} onChange={setDraft} />
        </>
      ) : (
        <form id="scribble-text" className="scribble-form" onSubmit={(e) => { e.preventDefault(); handIn(); }}>
          <h2>{PROMPTS[stage].title}</h2>
          {task && (task.content.missed
            ? <p className="paper empty">{players[task.content.seat].name} ran out of time and drew nothing. What was it meant to be?</p>
            : <SavedDrawing room={room} book={task.book} page={task.page} label="The drawing to describe" />)}
          <label>
            {PROMPTS[stage].label}
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={80} name="scribble" autoComplete="off" enterKeyHint="done" required />
          </label>
        </form>
      )}
    </Cabinet>
  );
};

const Waiting = ({ room, options, error }) => {
  const { game, players } = room;
  const busy = players.filter((_, seat) => !game.ready[seat]);
  return (
    <Cabinet game={NAME} title="Scribble Gossip" options={options}>
      <Hud game={game} />
      <p className="status" role="status">{error || `Done! Waiting for ${busy.length === 1 ? busy[0].name : `${busy.length} players`}…`}</p>
      <ul className="scribble-ready">
        {players.map(({ name }, seat) => <li key={name} className={game.ready[seat] ? 'done' : ''}>{name}<span>{game.ready[seat] ? 'Done' : 'Busy'}</span></li>)}
      </ul>
    </Cabinet>
  );
};

const Page = ({ room, act, book, number, page, isNew }) => {
  const { players, you, over } = room;
  const name = page.seat === you ? 'You' : players[page.seat].name;
  const whose = page.seat === you ? 'Your' : `${name}'s`;
  const verb = number === 0 ? 'started with' : page.drawing ? 'drew' : 'saw';
  return (
    <li className={`scribble-page ${page.seat === you ? 'mine-page' : ''}`}>
      <p className="scribble-author">{name} {page.missed ? 'ran out of time' : verb}</p>
      {page.drawing && !page.missed && <SavedDrawing room={room} book={book} page={number} label={`${whose} drawing`} replay={isNew} />}
      {page.text && <p className="scribble-text">{page.text}</p>}
      {!page.missed && (page.seat === you || over
        ? page.hearts > 0 && <p className="heart"><PixelArt name="hearts" /> {page.hearts}</p>
        : (
          <button type="button" className="heart" aria-pressed={page.liked} aria-label={`Heart for ${whose} page, ${page.hearts} so far`} onClick={() => act('like', { book, page: number })}>
            <PixelArt name="hearts" /> {page.hearts}
          </button>
        ))}
    </li>
  );
};

const Book = ({ room, act, book, isNew }) => {
  const pages = room.game.books[book];
  const last = useRef(null);
  const count = pages.length;
  useEffect(() => {
    if (!isNew) return;
    play('press');
    last.current?.scrollIntoView?.({ block: 'center', behavior: isCalm() ? 'instant' : 'smooth' });
  }, [count, book, isNew]);
  return (
    <ol className="scribble-book">
      {pages.map((page, i) => <Page key={`${book}/${i}`} room={room} act={act} book={book} number={i} page={page} isNew={isNew && i === count - 1} />)}
      <li ref={last} aria-hidden="true" />
    </ol>
  );
};

const bookTitle = ({ players, you }, book) => (book === you ? 'Your book' : `${players[book].name}'s book`);

const Reveal = ({ room, act, options, error }) => {
  const { game, players } = room;
  const isBookDone = game.books[game.open].length === game.rounds;
  const next = game.lastPage ? 'Finish' : isBookDone ? 'Next book' : 'Next page';
  const controls = game.canTurn && <div className="buttons"><button className="button gold" onClick={() => act('turn', { after: game.turned })}>{next}</button></div>;
  return (
    <Cabinet game={NAME} title="Scribble Gossip" options={options} controls={controls}>
      <p className="hud"><span>Book {game.open + 1} of {players.length}</span></p>
      <h2>{bookTitle(room, game.open)}</h2>
      <p className="status" role="status">{error || (game.canTurn ? 'You turn the pages. Read it out loud!' : `${players[game.open].name} turns the pages.`)}</p>
      <Book room={room} act={act} book={game.open} isNew />
    </Cabinet>
  );
};

const Ending = ({ room, act, options, error }) => {
  const { game, players, winners, you } = room;
  const [book, setBook] = useState(you);
  const names = winners.map((seat) => (seat === you ? 'You' : players[seat].name));
  const title = names.length === 0 ? 'The end!' : `${new Intl.ListFormat('en').format(names)} got the most hearts!`;
  return (
    <Cabinet game={NAME} title="Scribble Gossip" options={options} outcome={winners.includes(you) ? 'win' : null}>
      <p role="alert" className="error">{error}</p>
      <RoomResult room={room} title={title} act={act} />
      <ul className="hud tally" aria-label="Hearts">
        {players.map(({ name }, seat) => <li key={name} className={winners.includes(seat) ? 'turn' : ''}>{seat === you ? 'You' : name}: {game.hearts[seat]}</li>)}
      </ul>
      <label className="scribble-choice">
        Look through the books again
        <select value={book} onChange={(e) => setBook(Number(e.target.value))}>
          {players.map(({ name }, seat) => <option key={name} value={seat}>{bookTitle(room, seat)}</option>)}
        </select>
      </label>
      <Book room={room} act={act} book={book} isNew={false} />
    </Cabinet>
  );
};

const ScribbleTable = ({ room, act, leave, error }) => {
  const { game, you } = room;
  const shared = { room, act, error, options: <button className="button quiet" onClick={leave}>Leave</button> };
  if (game.hearts) return <Ending {...shared} />;
  if (game.stage === 'Reveal') return <Reveal {...shared} />;
  if (game.ready[you]) return <Waiting {...shared} />;
  return <Task key={`${game.id}/${game.round}`} {...shared} />;
};

const ScribbleGossipGame = () => <RoomGame name={NAME} title="Scribble Gossip" Table={ScribbleTable} />;
export default ScribbleGossipGame;

import { useEffect, useState } from 'react';
import { play } from '../../audio/sound';
import { readPhoto, useAwake, useCamera, vibrate } from '../../hooks/sensors';
import Cabinet from '../shared/Cabinet';
import RoomGame, { RoomResult } from '../shared/RoomGame';
import Sensor from './Sensor';

const NAME = 'scavenger';
const TITLE = 'Scavenger Hunt';
const list = (names) => new Intl.ListFormat('en').format(names);

const KINDS = {
  Color: ['Color hunt', 'You get a color. Run, and be the first to point your camera at something that has it.'],
  Thing: ['Photo hunt', 'You get a strange thing to find. Take a photo of it, and then the others decide whether it fits.'],
  Bank: ['Color bank', 'Scan as many different colors as you can. Every shade only counts once, for whoever brings it first.'],
  Tiny: ['Tiny world', 'Take a photo of something from as close as you can. Then the others have to find the real thing.'],
};

const taskOf = ({ kind, task }) => {
  if (kind === 'Color') return `Find something ${task.toLowerCase()}!`;
  if (kind === 'Thing') return `Find ${task}!`;
  return kind === 'Bank' ? 'Scan as many colors as you can!' : 'Take a close-up of something in this house!';
};

// The camera's picture with a ring around what counts. Without permission, the phone's own camera app does the job.
const Viewfinder = ({ camera, wantsColor, onShot }) => {
  const [failed, setFailed] = useState(false);
  const [hasPicture, setHasPicture] = useState(false);
  const shoot = () => {
    const shot = { photo: wantsColor ? null : camera.takePhoto(), color: camera.readColor() };
    if (shot.color) onShot(shot);
  };
  const open = async (e) => {
    const [file] = e.target.files;
    e.target.value = ''; // So the same photo can be picked again
    if (!file) return;
    try {
      onShot(await readPhoto(file));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  if (camera.state !== 'on') {
    return (
      <Sensor name="camera" sensor={camera}>
        <label className="button quiet camera-app">Use the camera app<input type="file" accept="image/*" capture="environment" onChange={open} /></label>
        {failed && <p role="alert">That photo can&apos;t be read. Try another one.</p>}
      </Sensor>
    );
  }
  return (
    <div className="viewfinder">
      <div><video ref={camera.attach} autoPlay playsInline muted onLoadedData={() => setHasPicture(true)} aria-label="What your camera sees" />{wantsColor && <i aria-hidden="true" />}</div>
      <button type="button" className="button gold" disabled={!hasPicture} onClick={shoot}>{wantsColor ? 'Scan this color' : 'Take the photo'}</button>
    </div>
  );
};

const Hunt = ({ room, act, camera }) => {
  const { kind, scan, task, finished } = room.game;
  const [shot, setShot] = useState(null);
  const [sending, setSending] = useState(false);
  const wantsColor = kind === 'Color' || kind === 'Bank';

  const take = async (taken) => {
    if (!wantsColor) setShot(taken.photo);
    else if (!sending) {
      setSending(true);
      await act('scan', taken.color);
      setSending(false);
    }
  };
  const handIn = async () => {
    setSending(true);
    await act('photo', { photo: shot.slice(shot.indexOf(',') + 1) });
    setSending(false);
  };

  if (finished.includes(room.you)) {
    return <p className="hunt-done">{wantsColor ? 'Found it!' : 'Your photo is in!'} Waiting for the others.</p>;
  }
  if (shot) {
    return (
      <div className="viewfinder">
        <div><img src={shot} alt="What you took" /></div>
        <div className="buttons">
          <button type="button" className="button gold" disabled={sending} onClick={handIn}>Use this photo</button>
          <button type="button" className="button quiet" onClick={() => setShot(null)}>Take another</button>
        </div>
      </div>
    );
  }
  return (
    <>
      <Viewfinder camera={camera} wantsColor={wantsColor} onShot={take} />
      {scan && (
        <p className="scan" role="status"><i style={{ background: scan.color }} aria-hidden="true" />
          {kind === 'Color' ? `That's ${scan.name.toLowerCase()}. Keep looking for ${task.toLowerCase()}!` : scan.counts ? 'In the bank!' : 'The bank already has that shade.'}
        </p>
      )}
    </>
  );
};

const Judge = ({ room, act, photoOf, nameOf }) => {
  const others = room.game.finished.filter((seat) => seat !== room.you);
  const [approved, setApproved] = useState(others);
  const toggle = (seat) => setApproved(approved.includes(seat) ? approved.filter((other) => other !== seat) : [...approved, seat]);
  if (room.game.voted || others.length === 0) return <p className="hunt-done">Waiting for the others to vote.</p>;
  return (
    <form className="ballot" onSubmit={(e) => { e.preventDefault(); act('judge', { approved }); }}>
      <ul className="photos">
        {others.map((seat) => (
          <li key={seat}>
            {photoOf(seat)}
            <label className="court-heard"><input type="checkbox" checked={approved.includes(seat)} onChange={() => toggle(seat)} />{nameOf(seat)}&apos;s photo fits</label>
          </li>
        ))}
      </ul>
      <button className="button gold">Vote</button>
    </form>
  );
};

const ScavengerTable = ({ room, act, leave, error }) => {
  const { game, players, you, over, winners, code, seatId } = room;
  const { stage, number, count, kind, secondsLeft, photographer, finished, bank, photos, gained, scores } = game;
  const camera = useCamera();
  useAwake(!over);
  const nameOf = (seat) => (seat === you ? 'You' : players[seat].name);
  const [title, explanation] = KINDS[kind];
  const isYours = photographer === you;

  useEffect(() => {
    if (stage === 'Result') play('last');
    else play('press');
    if (stage === 'Hunt') vibrate(200);
  }, [stage, number, photographer]);

  // A photo can be gone after a restart of the server
  const photoOf = (seat) => (photos.includes(seat)
    ? <img src={`/api/${NAME}/${code}/${seatId}/photo/${seat}?round=${number}`} alt={seat === you ? 'Your photo' : `Photo by ${players[seat].name}`} />
    : <p className="muted">This photo got lost.</p>);

  const next = <button className="button gold" onClick={() => act('next', { afterRound: number })}>{number === count ? 'Finish' : 'Next round'}</button>;
  const controls = over ? null
    : stage === 'Ready' ? <div className="buttons"><button className="button gold" onClick={() => act('begin', { afterRound: number })}>Everybody ready? Go!</button></div>
      : stage === 'Result' ? <div className="buttons">{next}</div>
        : isYours ? (
          <div className="buttons" role="group" aria-label="Who found it first?">
            {players.map(({ name }, seat) => seat !== you && <button key={name} className="button" onClick={() => act('found', { finder: seat })}>{name} found it</button>)}
            <button className="button quiet" onClick={() => act('found', { finder: null })}>Nobody did</button>
          </div>
        ) : null;

  const status = stage === 'Ready' ? explanation
    : stage === 'Hunt' ? taskOf(game)
      : stage === 'Judge' ? `Do these photos show ${game.task}?`
        : stage === 'Search' ? (isYours ? 'Everybody is looking for this. Press the name of whoever shows you the real thing first.' : `Find this, and show it to ${players[photographer].name}!`)
          : finished.length === 0 && bank.length === 0 ? 'Nobody found anything!' : kind === 'Thing' ? `The task was to find ${game.task}.` : 'That was it! Here are the points.';

  return (
    <Cabinet game={NAME} title={TITLE} options={<button className="button quiet" onClick={leave}>Leave</button>} controls={controls} outcome={winners.includes(you) ? 'win' : over ? 'lose' : null}>
      <p className="hud">
        <span>Round {number} of {count}</span>
        {secondsLeft !== null && <span className={secondsLeft <= 10 ? 'hurry' : ''} role="timer">{secondsLeft} s</span>}
      </p>
      <p role="alert" className="error">{error}</p>
      {over ? <RoomResult room={room} title={`${list(winners.map(nameOf))} won the hunt!`} act={act} /> : (
        <>
          <p className="court-kind"><strong>{title}</strong></p>
          <p className="status hunt-task" role="status">{status}</p>
          {stage === 'Ready' && <Sensor name="camera" sensor={camera}><p className="muted">Turn it on now, so you&apos;re quick later.</p></Sensor>}
          {stage === 'Hunt' && <Hunt key={number} room={room} act={act} camera={camera} />}
          {stage === 'Judge' && <Judge key={number} room={room} act={act} photoOf={photoOf} nameOf={nameOf} />}
          {stage === 'Search' && <div className="photos one">{photoOf(photographer)}</div>}
          {stage === 'Result' && finished.length > 0 && kind !== 'Color' && (
            <ul className="photos">{finished.map((seat) => <li key={seat}>{photoOf(seat)}<p>{nameOf(seat)}: {gained[seat] > 0 ? `+${gained[seat]}` : 'no points'}</p></li>)}</ul>
          )}
          {bank.length > 0 && (
            <ul className="bank" aria-label="Colors in the bank">
              {players.map(({ name }, seat) => (
                <li key={name}>{nameOf(seat)}: {bank.filter((banked) => banked.seat === seat).length}
                  <span aria-hidden="true">{bank.filter((banked) => banked.seat === seat).map(({ color }) => <i key={color} style={{ background: color }} />)}</span>
                </li>
              ))}
            </ul>
          )}
          {stage === 'Hunt' && finished.length > 0 && <p className="muted">Done: {list(finished.map(nameOf))}</p>}
        </>
      )}
      <ul className="hud tally" aria-label="Points">
        {players.map(({ name }, seat) => <li key={name} className={winners.includes(seat) ? 'turn' : ''}>{nameOf(seat)}: {scores[seat]}{stage === 'Result' && !over && gained[seat] > 0 && ` (+${gained[seat]})`}</li>)}
      </ul>
    </Cabinet>
  );
};

const ScavengerGame = () => <RoomGame name={NAME} title={TITLE} Table={ScavengerTable} />;
export default ScavengerGame;

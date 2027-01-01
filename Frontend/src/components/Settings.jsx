import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useArcade } from '../arcade/Arcade';
import { GAMES } from '../games/catalog';
import { pauseMusic, playMusic } from '../audio/music';
import { changeSettings, DEFAULTS, useSettings } from '../settings';
import { play } from '../audio/sound';
import { LegalLinks } from '../pages/LegalPage';
import PixelArt from './PixelArt';

// Clicks, and music that fits the page. Browsers keep a page silent until the player does something on it.
export const Sounds = () => {
  const { muted, music, gameMusic } = useSettings();
  const { pathname } = useLocation();
  const [awake, setAwake] = useState(false);
  const [hidden, setHidden] = useState(false);
  const inGame = GAMES.some(({ path }) => path === pathname);

  useEffect(() => {
    const wake = () => setAwake(true);
    const press = (e) => e.target.closest?.('.button, .tile, .card[role="button"], button.slot, button.tap') && play('press');
    const look = () => setHidden(document.hidden);
    document.addEventListener('click', press);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('click', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    return () => {
      document.removeEventListener('click', press);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('click', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);

  useEffect(() => {
    if (!awake) return;
    if (hidden) pauseMusic();
    else playMusic(muted || (inGame && !gameMusic) ? null : inGame ? 'table' : 'floor', music);
  }, [awake, hidden, muted, music, gameMusic, inGame]);
  return null;
};

export const MuteButton = () => {
  const { muted } = useSettings();
  return (
    <button className="button quiet icon" aria-label="Sound" aria-pressed={!muted} title={muted ? 'Turn the sound on' : 'Turn the sound off'} onClick={() => changeSettings({ muted: !muted })}>
      <PixelArt name={muted ? 'muted' : 'speaker'} />
    </button>
  );
};

const Switch = ({ name, label, hint }) => {
  const settings = useSettings();
  return (
    <label className="setting">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={settings[name]} onChange={(e) => changeSettings({ [name]: e.target.checked })} />
    </label>
  );
};
const Slider = ({ name, label, onDone }) => {
  const settings = useSettings();
  return (
    <label className="setting">
      <span>{label}</span>
      <input type="range" min="0" max="100" step="5" value={settings[name]} onChange={(e) => changeSettings({ [name]: Number(e.target.value), muted: false })} onPointerUp={onDone} onKeyUp={onDone} />
    </label>
  );
};
const Choice = ({ name, label, options }) => {
  const settings = useSettings();
  return (
    <fieldset className="setting choice">
      <legend>{label}</legend>
      <div className="options-row">
        {Object.entries(options).map(([value, text]) => (
          <label key={value}>
            <input type="radio" name={name} checked={settings[name] === value} onChange={() => changeSettings({ [name]: value })} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

const ROOM_HINTS = {
  auto: 'Sharp when your device can keep up.',
  sharp: 'Always the sharpest picture. Needs a good graphics chip.',
  light: 'Half the frames, for older devices and longer battery life.',
  off: 'A flat page instead of the 3D room.',
};

const Settings = () => {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const settings = useSettings();
  const { room, supported } = useArcade();

  useEffect(() => {
    if (open) dialogRef.current.showModal();
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    room?.rest(true);
    return () => room?.rest(false);
  }, [open, room]);

  const close = () => dialogRef.current.close();
  return (
    <>
      <button className="button quiet icon" aria-haspopup="dialog" aria-label="Settings" title="Settings" onClick={() => setOpen(true)}><PixelArt name="gear" /></button>
      {open && createPortal(
        <dialog ref={dialogRef} className="settings" aria-labelledby="settings-title" onClose={() => setOpen(false)} onClick={(e) => e.target === e.currentTarget && close()}>
          <header>
            <h2 id="settings-title">Settings</h2>
            <button className="button quiet" onClick={close}>Done</button>
          </header>
          <div className="settings-list">
            <h3>Sound</h3>
            <label className="setting">
              <span>All sound</span>
              <input type="checkbox" role="switch" checked={!settings.muted} onChange={(e) => changeSettings({ muted: !e.target.checked })} />
            </label>
            <Slider name="music" label="Music" />
            <Slider name="sound" label="Effects" onDone={() => play('press')} />
            <Switch name="gameMusic" label="Music during games" hint="A quieter tune than on the arcade floor." />

            <h3>Picture</h3>
            {supported && (
              <>
                <Choice name="room" label="3D arcade" options={{ auto: 'Automatic', sharp: 'Sharp', light: 'Light', off: 'Off' }} />
                <p className="muted">{ROOM_HINTS[settings.room]}</p>
              </>
            )}
            <Choice name="text" label="Text size" options={{ normal: 'Normal', large: 'Large', largest: 'Largest' }} />
            <Switch name="motion" label="Movement" hint="Flying cards and camera flights. Off if your device asks for less motion." />
            <Switch name="lines" label="Old screen lines" hint="Thin lines over the game, like on an old TV." />

            <h3>Cards</h3>
            <Switch name="fourColors" label="Four colors" hint="Green clubs and blue diamonds, so suits are easier to tell apart." />

            <button className="button quiet reset" onClick={() => changeSettings(DEFAULTS)}>Reset all settings</button>
            <div onClick={close}><LegalLinks /></div>
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
};

export default Settings;

const NAMES = { camera: 'camera', microphone: 'microphone', motion: 'motion sensor' };

// A button that turns on one of the phone's sensors, and what to do if that doesn't work. Nothing once it's on.
const Sensor = ({ name, sensor, children }) => {
  const { state, start } = sensor;
  if (state === 'on') return null;
  return (
    <div className="sensor">
      {state === 'missing' && (window.isSecureContext
        ? <p>This device has no {NAMES[name]} that the game can use. Try a phone.</p>
        : <p>Browsers only allow the {NAMES[name]} on a secure page. Start the arcade with <strong>npm run lan</strong>, and open the link of the QR code, which begins with https.</p>)}
      {state === 'denied' && <p>Your browser doesn&apos;t allow the {NAMES[name]}. Allow it in the settings for this page, and reload.</p>}
      {state !== 'missing' && <button type="button" className="button gold" disabled={state === 'asking'} onClick={start}>Turn on the {NAMES[name]}</button>}
      {children}
    </div>
  );
};

export default Sensor;

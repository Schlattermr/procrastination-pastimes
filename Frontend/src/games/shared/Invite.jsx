import { useEffect, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';

const isThisComputer = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// Other devices can't open "localhost", so ask the web server for its address on the network. Null if it isn't shared.
const findOrigin = async () => {
  if (!isThisComputer) return window.location.origin;
  try {
    return (await (await fetch('/network-address')).json()).origin ?? null;
  } catch {
    return null;
  }
};

const useOrigin = () => {
  const [origin, setOrigin] = useState(isThisComputer ? undefined : window.location.origin); // undefined while loading

  useEffect(() => {
    let gone = false;
    findOrigin().then((found) => !gone && setOrigin(found));
    return () => { gone = true; };
  }, []);
  return origin;
};

// For a game without a lobby that belongs on a phone: how to get it there from this computer
export const OnPhone = ({ path }) => {
  const origin = useOrigin();
  if (!isThisComputer || origin === undefined) return null;
  return (
    <div className="invite">
      {origin ? <><QrCode text={`${origin}${path}`} label="QR code of this page" /><p>Scan this with the phone that should play it.</p></>
        : <p>To play this on a phone, start the arcade with <strong>npm run lan</strong>.</p>}
    </div>
  );
};

// A link and a QR code that open the lobby on a friend's device
const Invite = ({ name, code }) => {
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  const linkRef = useRef(null);

  const link = `${origin ?? window.location.origin}/${name}?join=${code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch { // Browsers only allow that on localhost or HTTPS
      linkRef.current.select();
      setCopied(document.execCommand('copy'));
    }
  };

  return (
    <div className="invite">
      {origin && <QrCode text={link} />}
      {origin && <p>Friends on your network can scan this with their phone&apos;s camera, or open the link. The first time, the phone warns that the connection isn&apos;t private: this computer made the certificate itself. Go on anyway, under Advanced or Show Details.</p>}
      {origin === null && <p>This link only works in another window on this computer. To invite other devices, start the arcade with <strong>npm run lan</strong>.</p>}
      <div className="join">
        <input ref={linkRef} className="link" aria-label="Invite link" value={link} readOnly onFocus={(e) => e.target.select()} />
        <button className="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
    </div>
  );
};

const QrCode = ({ text, label = 'QR code of the invite link' }) => {
  const code = qrcode(0, 'M'); // 0 picks the smallest size that fits
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return ( // Scanners need the white edge
    <svg className="qr" viewBox={`-4 -4 ${size + 8} ${size + 8}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <path fill="#fff" d={`M-4-4h${size + 8}v${size + 8}h-${size + 8}z`} />
      <path fill="#000" d={path} />
    </svg>
  );
};

export default Invite;

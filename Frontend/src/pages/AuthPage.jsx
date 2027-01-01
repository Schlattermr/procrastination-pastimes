import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { useUser } from '../UserContext';
import Close from '../components/Close';

// The same rules as RegisterDto.cs. Only the server has the list of common passwords.
const checksFor = (username, password, confirmPassword) => [
  { text: 'At least 8 characters', met: password.length >= 8 },
  { text: 'Not your username', met: password !== '' && password.toLowerCase() !== username.toLowerCase() },
  { text: 'The same in both boxes', met: password !== '' && password === confirmPassword },
];

// Handles both logging in and registering. Registering also logs you in.
const AuthPage = ({ mode }) => {
  const registering = mode === 'register';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const user = useUser();
  const navigate = useNavigate();
  const { state } = useLocation(); // Where to go back to
  const created = useRef(null); // An account that was made, but couldn't be logged in to yet

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (registering && password !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      const body = { username, password };
      let response = registering && created.current !== username ? await api('auth/register', { method: 'POST', body }) : { ok: true };
      if (response.ok) {
        created.current = username;
        response = await api('auth/login', { method: 'POST', body });
      }
      if (response.ok) {
        user.setUsername(response.data.username);
        navigate('/homepage');
        return;
      }
      setMessage(errorMessage(response));
    } catch {
      setMessage("Can't reach the server. Please try again.");
    }
    setBusy(false);
  };

  return (
    <form className="auth" onSubmit={handleSubmit}>
      <Close />
      <h1>{registering ? 'Register' : 'Log in'}</h1>
      <label>
        Username
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          spellCheck={false}
          required
          maxLength={50}
          {...(registering && { minLength: 3, pattern: '[A-Za-z0-9_.\\-]+', title: 'Letters, numbers, _, . and - only', 'aria-describedby': 'username-rules' })}
        />
      </label>
      {registering && <p className="hint" id="username-rules">3 to 50 letters, numbers, dots, dashes or underscores.</p>}
      <label>
        Password
        <input
          type={shown ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={registering ? 'new-password' : 'current-password'}
          required
          {...(registering && { minLength: 8, maxLength: 72, 'aria-describedby': 'password-rules' })}
        />
      </label>
      {registering && (
        <label>
          Confirm password
          <input
            type={shown ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
      )}
      <label className="show-password"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />Show password</label>
      {registering && (
        <div className="password-rules" id="password-rules">
          <strong>Your password must be:</strong>
          <ul>
            {checksFor(username, password, confirmPassword).map(({ text, met }) => (
              <li key={text} className={met ? 'met' : ''}>{text}{met && <span className="visually-hidden"> (done)</span>}</li>
            ))}
            <li className="later">Hard to guess. Common ones like &ldquo;password123&rdquo; are refused, so try a few unrelated words.</li>
          </ul>
          <p>Capitals, numbers and symbols are welcome but not required. The longest is 72 characters.</p>
        </div>
      )}
      {registering && <p className="hint">By creating an account you agree to the <Link to="/terms" target="_blank">terms</Link>. The <Link to="/privacy" target="_blank">privacy policy</Link> says what we keep.</p>}
      <button className="button" disabled={busy}>{registering ? 'Create account' : 'Log in'}</button>
      <p role="alert" className="error">{message}</p>
      {registering ? (
        <p>Already have an account? <Link to="/login" state={state}>Log in</Link></p>
      ) : (
        <p>New here? <Link to="/register" state={state}>Create an account</Link></p>
      )}
    </form>
  );
};

export default AuthPage;

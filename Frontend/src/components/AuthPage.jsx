import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { useUser } from '../UserContext';

// Handles both logging in and registering. Registering also logs you in.
const AuthPage = ({ mode }) => {
  const registering = mode === 'register';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const user = useUser();
  const navigate = useNavigate();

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
      let response = registering ? await api('auth/register', { method: 'POST', body }) : { ok: true };
      if (response.ok) response = await api('auth/login', { method: 'POST', body });
      if (response.ok) {
        user.setUsername(username);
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
          {...(registering && { minLength: 3, pattern: '[A-Za-z0-9_.\\-]+', title: 'Letters, numbers, _, . and - only' })}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={registering ? 'new-password' : 'current-password'}
          required
          {...(registering && { minLength: 8, maxLength: 72 })}
        />
      </label>
      {registering && (
        <label>
          Confirm password
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
      )}
      <button className="button" disabled={busy}>{registering ? 'Create account' : 'Log in'}</button>
      <p role="alert" className="error">{message}</p>
      {registering ? (
        <p>Already have an account? <Link to="/login">Log in</Link></p>
      ) : (
        <p>New here? <Link to="/register">Create an account</Link></p>
      )}
    </form>
  );
};

export default AuthPage;

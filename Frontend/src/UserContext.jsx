import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';

const UserContext = createContext({ username: null, setUsername: () => {} });

export const useUser = () => useContext(UserContext);

export function UserProvider({ children }) {
  const [username, setUsername] = useState(null);

  useEffect(() => {
    api('auth/me')
      .then(({ ok, data }) => ok && setUsername(data.username))
      .catch(() => {}); // Offline: carry on as a guest
  }, []);

  return <UserContext value={{ username, setUsername }}>{children}</UserContext>;
}

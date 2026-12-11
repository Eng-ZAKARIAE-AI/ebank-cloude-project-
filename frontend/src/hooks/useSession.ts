import { useCallback, useEffect, useState } from 'react';
import { setAccessToken, UNAUTHORIZED_EVENT } from '../services/api';
import type { Session } from '../types';

export function useSession() {
  const [session, setSession] = useState<Session>();

  const logout = useCallback(() => {
    setAccessToken();
    window.history.replaceState(null, '', '/login');
    setSession(undefined);
  }, []);

  function signIn(loggedIn: Session) {
    setAccessToken(loggedIn.access_token);
    window.history.replaceState(null, '', '/dashboard');
    setSession(loggedIn);
  }

  useEffect(() => {
    if (window.location.pathname !== '/register') window.history.replaceState(null, '', '/login');
    window.addEventListener(UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  return { session, signIn, logout };
}

import { useState, useLayoutEffect } from 'react';
import axios from 'axios';

export interface UserState {
  token: string | null;
  role: string | null;
  name: string | null;
}

export const useAuth = () => {
  const [authState, setAuthState] = useState<UserState>(() => {
    const token = localStorage.getItem('fb_token');
    const role = localStorage.getItem('fb_role');
    const name = localStorage.getItem('fb_name');
    return { token, role, name };
  });

  const login = (token: string, role: string, name: string) => {
    localStorage.setItem('fb_token', token);
    localStorage.setItem('fb_role', role);
    localStorage.setItem('fb_name', name);
    setAuthState({ token, role, name });
  };

  const logout = () => {
    localStorage.removeItem('fb_token');
    localStorage.removeItem('fb_role');
    localStorage.removeItem('fb_name');
    setAuthState({ token: null, role: null, name: null });
  };

  // The server no longer accepts this login (expired or invalid), so go back to
  // the login page instead of leaving the user on screens that cannot load.
  // A layout effect, so it is ready before any page sends its first request.
  useLayoutEffect(() => {
    const id = axios.interceptors.response.use(undefined, (err) => {
      if (err.response?.status === 401) logout();
      return Promise.reject(err);
    });
    return () => axios.interceptors.response.eject(id);
  }, []);

  return {
    token: authState.token,
    role: authState.role,
    name: authState.name,
    isAuthenticated: !!authState.token,
    login,
    logout
  };
};

import { useState, useEffect } from 'react';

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

  return {
    token: authState.token,
    role: authState.role,
    name: authState.name,
    isAuthenticated: !!authState.token,
    login,
    logout
  };
};

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AuthError, authRequest, getProfile } from '../lib/auth';
import type { AuthUser } from '../lib/auth';
import { configureApiAuth, errorMessage } from '../lib/api';

interface Session { token: string; user: AuthUser }
interface AuthContextValue {
  session: Session | null;
  sessionError: string;
  login: (email: string, password: string, role: AuthUser['role']) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionError, setSessionError] = useState('');
  const logout = useCallback(() => { configureApiAuth(null); setSession(null); setSessionError(''); }, []);

  const expire = useCallback(() => {
    configureApiAuth(null);
    setSession(null);
    setSessionError('Your session expired. Please sign in again.');
  }, []);

  useLayoutEffect(() => {
    configureApiAuth(session?.token ?? null, expire);
    return () => configureApiAuth(null);
  }, [session?.token, expire]);

  async function login(email: string, password: string, role: AuthUser['role']) {
    const result = await authRequest<{ access_token: string }>('/api/auth/login', { body: { email, password } });
    if (!result.access_token) throw new Error('The login response did not include an access token.');
    const user = await getProfile(result.access_token);
    if (user.role !== role) throw new Error(`This account is not a ${role} account. Select the correct role and try again.`);
    setSession({ token: result.access_token, user });
    setSessionError('');
  }

  const token = session?.token;
  useEffect(() => {
    if (!token) return;
    const currentToken = token;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const user = await getProfile(currentToken, controller.signal);
        if (!controller.signal.aborted) {
          setSession({ token: currentToken, user });
          setSessionError('');
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof AuthError && error.status === 401) expire();
        setSessionError(errorMessage(error));
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(check, 60_000);
      }
    }
    timer = setTimeout(check, 60_000);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [token, expire]);

  return <AuthContext.Provider value={{ session, sessionError, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

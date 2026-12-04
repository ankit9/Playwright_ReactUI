export interface AuthUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: 'Admin' | 'User';
  is_active: boolean;
}

export interface Registration {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

export class AuthError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export async function authRequest<T>(path: string, { body, token, signal }: {
  body?: unknown; token?: string; signal?: AbortSignal;
} = {}): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    signal,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data: unknown = await response.json();
  if (!response.ok) {
    let message = `Authentication request failed (${response.status}).`;
    if (typeof data === 'object' && data !== null && 'detail' in data) {
      if (typeof data.detail === 'string') message = data.detail;
      else if (Array.isArray(data.detail)) {
        const messages = data.detail.flatMap((item: unknown) =>
          typeof item === 'object' && item !== null && 'msg' in item && typeof item.msg === 'string' ? [item.msg] : []);
        if (messages.length) message = messages.join(' ');
      }
    }
    throw new AuthError(message, response.status);
  }
  return data as T;
}

export function getProfile(token: string, signal?: AbortSignal) {
  return authRequest<AuthUser>('/api/auth/me', { token, signal });
}

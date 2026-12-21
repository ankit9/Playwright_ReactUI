import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';
import { RunnerProvider } from './RunnerContext';
import { authRequest, getProfile } from '../lib/auth';

vi.mock('../lib/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/auth')>(),
  authRequest: vi.fn(),
  getProfile: vi.fn(),
}));

function Harness() {
  const { session, login } = useAuth();
  return session
    ? <RunnerProvider><span>Signed in</span></RunnerProvider>
    : <button onClick={() => login('test@example.com', 'password123', 'User')}>Sign in</button>;
}

it('configures the JWT before workspace polling starts, including under Strict Mode', async () => {
  vi.mocked(authRequest).mockResolvedValue({ access_token: 'login-jwt' });
  vi.mocked(getProfile).mockResolvedValue({
    id: 1, first_name: 'Test', last_name: 'User', email: 'test@example.com', role: 'User', is_active: true,
  });
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(JSON.stringify({
    rows: [], logs: [], success: 0, fail: 0, running: false, message: 'Ready',
  }), { headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', fetcher);
  const user = userEvent.setup();
  render(<StrictMode><AuthProvider><Harness /></AuthProvider></StrictMode>);
  expect(fetcher).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledWith('/api/state', expect.objectContaining({
    headers: { Authorization: 'Bearer login-jwt' },
  })));
  expect(fetcher.mock.calls.every(([path]) => path === '/api/state')).toBe(true);
});

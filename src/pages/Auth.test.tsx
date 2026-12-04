import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../state/AuthContext';
import AuthApp from '../AuthApp';
import { authRequest } from '../lib/auth';
import { api } from '../lib/api';
import type { AuthUser } from '../lib/auth';

vi.mock('../lib/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/auth')>(),
  authRequest: vi.fn(),
  getProfile: vi.fn(async () => profile),
}));
vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  api: vi.fn(async () => ({
    rows: [], logs: [], success: 0, fail: 0, running: false, message: 'Ready',
  })),
}));

const profile: AuthUser = { id: 1, first_name: 'Test', last_name: 'Person', email: 'test@example.com', role: 'User', is_active: true };

function setup(path = '/') {
  render(<MemoryRouter initialEntries={[path]}><AuthProvider><AuthApp /></AuthProvider></MemoryRouter>);
  return userEvent.setup();
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email address'), 'test@example.com');
  await user.type(screen.getByLabelText('Password'), 'password123');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('authentication screens and role navigation', () => {
  it('does not poll runner APIs before login and clears the workspace on logout', async () => {
    profile.role = 'User';
    vi.mocked(authRequest).mockResolvedValueOnce({ access_token: 'test-jwt' });
    const user = setup();
    expect(screen.getByRole('heading', { name: 'Sign in to your workspace' })).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
    await signIn(user);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create account' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(screen.getByRole('heading', { name: 'Sign in to your workspace' })).toBeInTheDocument();
  });

  it('shows admin creation and sends the JWT and selected role to the admin endpoint', async () => {
    profile.role = 'Admin';
    vi.mocked(authRequest)
      .mockResolvedValueOnce({ access_token: 'admin-jwt' })
      .mockResolvedValueOnce({ ...profile, email: 'new@example.com' });
    const user = setup('/users');
    await signIn(user);
    await screen.findByRole('heading', { name: 'Create account' });
    await user.type(screen.getByLabelText('First name'), 'New');
    await user.type(screen.getByLabelText('Last name'), 'User');
    await user.type(screen.getByLabelText('Email address'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.selectOptions(screen.getByLabelText('Account role'), 'Admin');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(authRequest).toHaveBeenLastCalledWith('/api/users', {
      token: 'admin-jwt', body: { first_name: 'New', last_name: 'User', email: 'new@example.com', password: 'password123', role: 'Admin' },
    }));
  });

  it('registers through the public API without permitting a role override', async () => {
    vi.mocked(authRequest).mockResolvedValueOnce({ ...profile, role: 'User' });
    const user = setup('/register');
    await user.type(screen.getByLabelText('First name'), 'New');
    await user.type(screen.getByLabelText('Last name'), 'User');
    await user.type(screen.getByLabelText('Email address'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create User account' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Account created');
    expect(authRequest).toHaveBeenCalledWith('/api/auth/register', {
      body: { first_name: 'New', last_name: 'User', email: 'new@example.com', password: 'password123' },
    });
  });

  it('surfaces login failures and does not open the workspace', async () => {
    vi.mocked(authRequest).mockRejectedValueOnce(new Error('Invalid credentials'));
    const user = setup('/login');
    await signIn(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
    expect(api).not.toHaveBeenCalled();
  });
});

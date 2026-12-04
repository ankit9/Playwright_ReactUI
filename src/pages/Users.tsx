import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';
import { AuthError, authRequest } from '../lib/auth';
import type { AuthUser, Registration } from '../lib/auth';
import { errorMessage } from '../lib/api';
import AuthFields from '../components/AuthFields';
import { Button, ErrorBanner, PageHeading } from '../components/UI';

export default function Users() {
  const { session, logout } = useAuth();
  const [values, setValues] = useState<Registration>({ first_name: '', last_name: '', email: '', password: '' });
  const [role, setRole] = useState<'User' | 'Admin'>('User');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<AuthUser | null>(null);
  if (!session || session.user.role !== 'Admin') return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setBusy(true); setError(''); setCreated(null);
    try {
      const result = await authRequest<AuthUser>('/api/users', { token: session.token, body: {
        ...values, first_name: values.first_name.trim(), last_name: values.last_name.trim(), email: values.email.trim(), role,
      } });
      setCreated(result);
      setValues({ first_name: '', last_name: '', email: '', password: '' });
    } catch (error) {
      setError(errorMessage(error));
      if (error instanceof AuthError && error.status === 401) logout();
    } finally { setBusy(false); }
  }
  return <>
    <PageHeading title="Create account" description="Administrator access: create a User or Admin account." />
    <div className="panel max-w-2xl p-6">
      <ErrorBanner message={error} />
      {created && <p role="status" className="mb-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-700">{created.role} account created for {created.email}.</p>}
      <form onSubmit={submit}>
        <AuthFields values={values} registration disabled={busy} onChange={(key, value) => setValues({ ...values, [key]: value })} />
        <label className="mt-4 block text-xs font-medium text-slate-600">Account role
          <select className="input mt-1.5" disabled={busy} value={role} onChange={(event) => setRole(event.target.value === 'Admin' ? 'Admin' : 'User')}>
            <option value="User">User</option><option value="Admin">Admin</option>
          </select>
        </label>
        <p className="mt-3 text-xs text-slate-500">The backend rechecks your current administrator role before creating an account.</p>
        <Button type="submit" variant="primary" disabled={busy} className="mt-6">{busy ? 'Creating...' : 'Create account'}</Button>
      </form>
    </div>
  </>;
}

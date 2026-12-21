import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { authRequest } from '../lib/auth';
import type { AuthUser, Registration } from '../lib/auth';
import { errorMessage } from '../lib/api';
import { Button, ErrorBanner } from '../components/UI';
import AuthFields from '../components/AuthFields';
import itcLogo from '../assets/Logo_ITC_400x140.png';

export default function AuthPage({ registration = false }: { registration?: boolean }) {
  const { session, login, sessionError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState<Registration>({ first_name: '', last_name: '', email: '', password: '' });
  const [role, setRole] = useState<AuthUser['role']>('User');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [registered, setRegistered] = useState(false);
  const from = new URLSearchParams(location.search).get('from');
  const destination = from?.startsWith('/') && !from.startsWith('//') && !/^\/(login|register)(\/|\?|$)/.test(from) ? from : '/';
  if (session) return <Navigate to={destination} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (registration) {
        await authRequest('/api/auth/register', { body: {
          ...values, first_name: values.first_name.trim(), last_name: values.last_name.trim(), email: values.email.trim(),
        } });
        setValues({ first_name: '', last_name: '', email: '', password: '' });
        setRegistered(true);
      } else {
        await login(values.email.trim(), values.password, role);
        navigate(destination, { replace: true });
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally { setBusy(false); }
  }

  return <main className="grid min-h-screen bg-[#f7f8fc] lg:grid-cols-2">
    <section className="hidden flex-col justify-between bg-[#111827] p-14 text-white lg:flex">
      <div className="max-w-[260px]">
        <div className="rounded-lg bg-white p-2"><img src={itcLogo} alt="ITC Convergence" className="block h-auto w-full" /></div>
        <div className="mt-3 text-[15px] font-bold tracking-wide">ITC Quality Engineering</div>
      </div>
      <div><div className="mb-6 inline-flex rounded-full bg-indigo-500/15 px-4 py-2 text-xs text-indigo-300">Your automation workspace</div>
        <h1 className="max-w-lg text-5xl font-semibold leading-tight tracking-tight">More confidence.<br />One workspace.</h1>
        <p className="mt-6 max-w-md text-sm leading-7 text-slate-400">Manage scenarios, track executions, and collaborate with clearly defined Admin and User accounts.</p>
      </div>
      <p className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={18} />Local environment. Only run commands you trust.</p>
    </section>
    <section className="flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 lg:hidden">
          <div className="mb-3 w-fit rounded-lg bg-white p-2"><img src={itcLogo} alt="ITC Convergence" className="block h-auto w-48" /></div>
          <div className="text-[15px] font-bold tracking-wide">ITC Quality Engineering</div>
        </div>
        <p className="mb-2 text-xs font-semibold tracking-widest text-indigo-600 uppercase">{registration ? 'Get started' : 'Welcome back'}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{registration ? 'Create your account' : 'Sign in to your workspace'}</h1>
        <p className="mt-3 mb-7 text-sm leading-6 text-slate-500">{registration ? 'Register as a User. Administrators can create additional User or Admin accounts after signing in.' : 'Use your Admin or User credentials. Your role is verified by the server.'}</p>
        <ErrorBanner message={error || sessionError} />
        {registered ? <div role="status" className="panel p-6">
          <h2 className="font-semibold text-emerald-700">Account created</h2><p className="mt-2 text-sm text-slate-500">Your User account is ready. Sign in to continue.</p>
          <Link to="/login" className="btn btn-primary mt-5">Go to sign in <ArrowRight size={16} /></Link>
        </div> : <form onSubmit={submit}>
          {!registration && <fieldset className="mb-5" disabled={busy}>
            <legend className="mb-2 text-xs font-medium text-slate-600">Sign in as</legend>
            <div className="grid grid-cols-2 gap-3">
              {(['User', 'Admin'] as const).map((option) => <label key={option}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm ${role === option ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600'}`}>
                <input type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} />
                {option}
              </label>)}
            </div>
          </fieldset>}
          <AuthFields values={values} registration={registration} disabled={busy} onChange={(key, value) => setValues({ ...values, [key]: value })} />
          <Button type="submit" variant="primary" className="mt-6 w-full" disabled={busy} icon={ArrowRight}>{busy ? 'Please wait...' : registration ? 'Create User account' : 'Sign in'}</Button>
        </form>}
        <p className="mt-6 text-center text-sm text-slate-500">{registration ? 'Already have an account?' : 'New to the workspace?'} <Link className="font-semibold text-indigo-600" to={registration ? '/login' : '/register'}>{registration ? 'Sign in' : 'Create an account'}</Link></p>
        <p className="mt-8 text-center text-xs text-slate-400">Passwords and access tokens are never saved to browser storage.</p>
      </div>
    </section>
  </main>;
}

import { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Activity, ArrowUpRight, Boxes, ChevronRight, CircleHelp, FileSpreadsheet, FlaskConical, History, LayoutDashboard, ListChecks, LogOut, Menu, ScrollText, ShieldCheck, Square, UserPlus, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRunner } from './state/RunnerContext';
import { Button, ErrorBanner } from './components/UI';
import Dashboard from './pages/Dashboard';
import Commands from './pages/Commands';
import Scenarios from './pages/Scenarios';
import ScenarioRun from './pages/ScenarioRun';
import { Batches, HistoryPage, Logs } from './pages/Execution';
import { useAuth } from './state/AuthContext';
import Users from './pages/Users';

const navigation: [string, string, LucideIcon][] = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/excel', 'Excel commands', FileSpreadsheet],
  ['/scenarios', 'Scenarios', ListChecks],
  ['/scenario-run', 'Scenario Run', FlaskConical],
  ['/batches', 'Batches', Boxes],
  ['/history', 'History', History],
  ['/logs', 'Execution logs', ScrollText],
];

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { state, connected, error, setError, busy, action } = useRunner();
  const { session, logout, sessionError } = useAuth();
  const user = session?.user;
  const items = user?.role === 'Admin' ? [...navigation, ['/users', 'Create account', UserPlus] as [string, string, LucideIcon]] : navigation;
  const { pathname } = useLocation();
  const current = items.find(([path]) => path === pathname)?.[1] || 'Workspace';

  return <div className="min-h-screen bg-[#f7f8fc]">
    {menuOpen && <button className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
      <Link to="/" className="flex items-center gap-3 px-6 pt-8 pb-9" onClick={() => setMenuOpen(false)}>
        <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-950/30"><FlaskConical size={23} /></div>
        <div><div className="text-lg font-bold tracking-tight text-white">playwright<span className="text-indigo-400">.</span></div>
          <div className="mt-0.5 whitespace-nowrap text-[8px] font-medium tracking-[0.12em] text-slate-500 uppercase">Automation workspace</div></div>
      </Link>
      <div className="px-6 pb-3 text-[10px] font-semibold tracking-[0.17em] text-slate-500 uppercase">Workspace</div>
      <nav aria-label="Main navigation" className="space-y-1 px-3">
        {items.map(([path, label, Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setMenuOpen(false)}
          className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>
          <Icon size={18} strokeWidth={1.7} /><span>{label}</span>
          {path === '/excel' && state && <span className="ml-auto rounded bg-white/10 px-2 py-0.5 text-[10px]">{state.rows.length}</span>}
        </NavLink>)}
      </nav>
      <div className="mt-auto px-4 pb-5">
        <div className="mb-5 rounded-xl border border-slate-700/60 bg-slate-800/40 p-4">
          <ShieldCheck size={21} className="mb-2 text-indigo-400" />
          <p className="text-xs font-medium text-slate-200">Your local workspace</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">Commands run on this computer.<br />Only run commands you trust.</p>
        </div>
        <a href="https://playwright.dev/docs/intro" target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2 text-xs text-slate-400 hover:text-white">
          <CircleHelp size={16} /> Playwright documentation <ArrowUpRight size={13} className="ml-auto" />
        </a>
        <div className="mt-5 flex items-center gap-3 border-t border-slate-800 px-2 pt-5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-slate-300">{user?.first_name.charAt(0)}{user?.last_name.charAt(0)}</div>
          <div className="min-w-0"><p className="truncate text-xs font-medium text-slate-200" title={user?.email}>{user?.first_name} {user?.last_name}</p><p className="mt-0.5 text-[10px] text-indigo-300">{user?.role}</p></div>
          <button type="button" className="ml-auto text-slate-400 hover:text-white" onClick={logout} aria-label="Sign out"><LogOut size={17} /></button>
        </div>
      </div>
    </aside>

    <div className="lg:ml-60">
      <header className="flex h-[76px] items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 sm:px-9">
        <div className="flex items-center gap-3">
          <button type="button" className="text-slate-500 lg:hidden" aria-label="Open navigation" onClick={() => setMenuOpen(true)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
          <span className="hidden text-sm text-slate-400 sm:inline">Workspace</span><ChevronRight size={14} className="hidden text-slate-300 sm:block" />
          <span className="text-sm font-medium text-slate-700">{current}</span>
        </div>
        <div className="flex items-center gap-4">
          <span className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
            <span className={`size-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {connected ? 'Backend connected' : 'Backend disconnected'}
          </span>
          <div className="hidden border-l border-slate-200 pl-4 text-xs text-slate-500 md:block">Local environment</div>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-[1600px] px-5 py-8 sm:px-9">
        <ErrorBanner message={error} onDismiss={() => setError('')} />
        <ErrorBanner message={sessionError} />
        {state?.running && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-800" role="status">
          <span className="flex items-center gap-2"><Activity size={18} />{state.stopping ? 'Stopping execution...' : 'Execution in progress. Completed commands will not be undone.'}</span>
          <Button icon={Square} variant="danger" disabled={busy || state.stopping} onClick={() => action('/api/stop')}>Stop execution</Button>
        </div>}
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/excel" element={<Commands />} />
          <Route path="/scenarios" element={<Scenarios />} />
          <Route path="/scenario-run" element={<ScenarioRun />} />
          <Route path="/batches" element={<Batches />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/users" element={<Users />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <footer className="mt-9 flex flex-wrap justify-between gap-2 border-t border-slate-200/80 pt-5 text-[11px] text-slate-400">
          <span>Playwright Automation Workspace</span>
          <span role="status">{connected ? state?.message : 'Start the local backend to connect.'}</span>
        </footer>
      </main>
    </div>
  </div>;
}

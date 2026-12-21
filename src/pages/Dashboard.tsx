import { Link } from 'react-router-dom';
import { ArrowDownToLine, ArrowRight, Check, CheckCircle2, FileSpreadsheet, FlaskConical, ListChecks, Terminal, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useRunner } from '../state/RunnerContext';
import { useAuth } from '../state/AuthContext';
import { Badge, EmptyState, PageHeading, RefreshButton, Table } from '../components/UI';
import { formatTime } from '../lib/format';
import { errorMessage } from '../lib/api';

const quickActions: [LucideIcon, string, string, string][] = [
  [FileSpreadsheet, 'Import Excel commands', 'Upload your .xlsx workbook', '/excel'],
  [ListChecks, 'Manage scenarios', 'Organize your SQL test library', '/scenarios'],
  [ArrowDownToLine, 'Review execution logs', 'Inspect output and results', '/logs'],
];

export default function Dashboard() {
  const { state, busy, refresh, setError } = useRunner();
  const isAdmin = useAuth().session?.user.role === 'Admin';
  const success = state?.success;
  const fail = state?.fail;
  const total = (success || 0) + (fail || 0);
  const rate = total ? Math.round((success || 0) / total * 100) : 0;
  const logs = [...(state?.logs || [])].reverse().slice(0, 5);
  const stats = [
    { label: 'Commands in table', value: state?.rows.length, icon: FileSpreadsheet, tone: 'indigo', description: 'Ready in your command workspace', to: '/excel' },
    { label: 'Successful executions', value: success, icon: CheckCircle2, tone: 'green', description: 'Across all recorded history', to: '/logs?outcome=SUCCESS' },
    { label: 'Failed executions', value: fail, icon: XCircle, tone: 'red', description: 'Review output to troubleshoot', to: '/logs?outcome=FAIL' },
    { label: 'Success rate', value: state ? total ? `${rate}%` : '-' : undefined, icon: FlaskConical, tone: 'purple', description: total ? `${total} recorded executions` : 'No executions recorded yet', to: '/history' },
  ];

  return <>
    <PageHeading title="Dashboard" description="A clear view of your automation. All in one place.">
      <RefreshButton loading={busy} onClick={() => { refresh().catch((error: unknown) => setError(errorMessage(error))); }} />
      <Link to="/scenario-run" className="btn btn-primary"><FlaskConical size={16} />Run scenarios</Link>
    </PageHeading>
    <div className="welcome-panel mb-7 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-indigo-100 p-7">
      <div className="min-w-0 flex-1"><div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-200/60 bg-white/60 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-indigo-600 uppercase"><span className="size-1.5 rounded-full bg-indigo-500" /> Your automation hub</div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Less repetition. More confidence.</h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-slate-500">Manage your test scenarios, run commands, and follow every execution from a single workspace.</p>
        <Link to="/scenarios" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-indigo-600">Explore scenarios <ArrowRight size={14} /></Link>
      </div>
      <div className="hidden shrink-0 items-center gap-4 pr-5 xl:flex" aria-hidden="true">
        <div className="rounded-xl border border-white bg-white/80 p-4 shadow-sm"><Terminal size={27} className="text-indigo-400" /></div>
        <div className="h-px w-8 bg-indigo-200" />
        <div className="rounded-2xl bg-indigo-600 p-5 text-white shadow-xl shadow-indigo-200"><FlaskConical size={34} strokeWidth={1.5} /></div>
        <div className="h-px w-8 bg-indigo-200" />
        <div className="rounded-xl border border-white bg-white/80 p-4 shadow-sm"><Check size={27} className="text-emerald-500" /></div>
      </div>
    </div>
    <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, value, icon: Icon, tone, description, to }) => {
        const content = <>
          <div className="mb-5 flex items-center justify-between"><span className="text-xs font-medium text-slate-500">{label}</span><div className={`stat-icon icon-${tone}`}><Icon size={18} /></div></div>
          <div className="text-3xl font-semibold tracking-tight text-slate-900">{value ?? '-'}</div>
          <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-slate-400">{description}{(to !== '/excel' || isAdmin) && <ArrowRight size={13} className="text-slate-300 group-hover:text-indigo-500" />}</div>
        </>;
        return to === '/excel' && !isAdmin
          ? <div key={label} className="panel stat-card p-5">{content}</div>
          : <Link key={label} to={to} className="panel stat-card group p-5 transition hover:-translate-y-0.5 hover:shadow-md">{content}</Link>;
      })}
    </div>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section className="panel min-w-0">
        <div className="panel-heading"><div><h2>Recent executions</h2><p>The latest activity from your command runner</p></div><Link to="/logs" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">View all <ArrowRight size={13} /></Link></div>
        <Table headers={['Scenario', 'Status', 'Executed at', '']} empty={state && !logs.length}
          emptyTitle="Your first run starts here" emptyDescription="Run an Excel command or a scenario to see real execution results.">
          {logs.map((log, i) => <tr key={log.execution_id || i}>
            <td><div className="flex items-center gap-2.5"><span className="rounded-lg bg-slate-100 p-2 text-slate-400"><Terminal size={14} /></span><span className="max-w-64 truncate font-medium text-slate-700" title={log.name}>{log.name}</span></div></td>
            <td><Badge status={log.outcome} /></td><td className="whitespace-nowrap text-xs text-slate-400">{formatTime(log.timestamp)}</td><td><Link to="/logs" aria-label={`View logs for ${log.name}`}><ArrowRight size={15} className="text-slate-400" /></Link></td>
          </tr>)}
        </Table>
        {!state && <EmptyState title="Connecting to your runner" description="Waiting for live backend data. No sample results are displayed." />}
        <div className="border-t border-slate-100 px-5 py-3 text-[10px] text-slate-400">Execution totals include all recorded history.</div>
      </section>
      <div className="space-y-6">
        <section className="panel p-5">
          <h2 className="text-sm font-semibold">Execution health</h2><p className="mt-1 text-xs text-slate-400">Historical command outcomes</p>
          <div className="my-6 flex items-end gap-2"><span className="text-3xl font-semibold tracking-tight">{state && total ? `${rate}%` : '-'}</span><span className="pb-1 text-xs text-slate-400">success rate</span></div>
          <div className="flex h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={total ? `${success} successful, ${fail} failed executions` : 'No recorded executions'}>
            <div className="bg-emerald-400" style={{ width: `${rate}%` }} /><div className="bg-rose-400" style={{ width: `${total ? 100 - rate : 0}%` }} />
          </div>
          <div className="mt-4 flex justify-between text-[11px]"><span className="flex items-center gap-1.5 text-slate-500"><span className="size-1.5 rounded-full bg-emerald-400" />Success <strong className="text-slate-700">{success ?? '-'}</strong></span><span className="flex items-center gap-1.5 text-slate-500"><span className="size-1.5 rounded-full bg-rose-400" />Failed <strong className="text-slate-700">{fail ?? '-'}</strong></span></div>
        </section>
        <section className="panel p-5">
          <h2 className="mb-4 text-sm font-semibold">Quick actions</h2>
          {quickActions.filter(([, , , to]) => to !== '/excel' || isAdmin).map(([Icon, title, detail, to]) => <Link key={to} to={to} className="flex items-center gap-3 rounded-lg py-3 hover:bg-slate-50">
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-500"><Icon size={16} /></span>
            <div><p className="text-xs font-medium text-slate-700">{title}</p><p className="mt-1 text-[10px] text-slate-400">{detail}</p></div><ArrowRight size={13} className="ml-auto text-slate-300" />
          </Link>)}
        </section>
      </div>
    </div>
  </>;
}

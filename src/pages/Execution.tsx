import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { History, Terminal } from 'lucide-react';
import { useRunner } from '../state/RunnerContext';
import { useResource } from '../hooks/useResource';
import { errorMessage } from '../lib/api';
import type { Batch, BatchResponse, BatchesResponse, LogEntry, RunsResponse, ScenarioRun } from '../types';
import { formatTime, runElapsed } from '../lib/format';
import { Badge, Button, ErrorBanner, Modal, PageHeading, RefreshButton, SearchInput, Table } from '../components/UI';

function RunTable({ runs }: { runs: ScenarioRun[] }) {
  return <Table headers={['Run', 'Status', 'Start time', 'End time', 'Elapsed', 'Output', 'History']} empty={!runs.length}
    emptyTitle="No runs recorded" emptyDescription="Scenario run history will appear after a tracked execution.">
    {runs.map((run) => <tr key={run.Id}>
      <td className="font-medium">#{run.Id}</td><td><Badge status={run.Status} /></td>
      <td className="whitespace-nowrap text-xs">{formatTime(run.StartTime)}</td><td className="whitespace-nowrap text-xs">{formatTime(run.EndTime)}</td>
      <td className="font-mono text-xs">{runElapsed(run)}</td>
      <td>{run.Outputpreview ? <details><summary className="cursor-pointer text-xs text-indigo-600">Show output</summary><pre className="output mt-3 max-w-lg">{run.Outputpreview}</pre></details> : '-'}</td>
      <td>{run.ScenariosId != null ? <Link to={`/history?scenariosId=${run.ScenariosId}`} aria-label={`History of scenario ${run.ScenariosId}`} className="text-indigo-500"><History size={16} /></Link> : '-'}</td>
    </tr>)}
  </Table>;
}

function BatchDetail({ id }: { id: number }) {
  const { data, error, loading, reload } = useResource<BatchResponse>(`/api/scenario-batches/${id}`, 2500);
  return <div className="border-t border-slate-100 bg-slate-50/50 p-4">
    <ErrorBanner message={error || data?.warning} />
    {data ? <RunTable runs={data.batch.runs} /> : <div className="flex items-center justify-between p-4 text-xs text-slate-500">{loading ? 'Loading batch details...' : 'Could not load batch.'}<RefreshButton onClick={reload} loading={loading} /></div>}
  </div>;
}

export function Batches() {
  const { data, error, loading, reload } = useResource<BatchesResponse>('/api/scenario-batches', 3000);
  const [query, setQuery] = useState('');
  const batches = (data?.batches || []).filter((batch) => `${batch.Id} ${batch.Status}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <PageHeading title="Batches" description="Follow grouped scenario executions and inspect each task."><RefreshButton onClick={reload} loading={loading} /></PageHeading>
    <ErrorBanner message={error || data?.warning} />
    <div className="panel">
      <div className="toolbar"><SearchInput value={query} onChange={setQuery} placeholder="Search batch ID or status..." /><span className="text-xs text-slate-400">Latest 1,000 batches</span></div>
      {!batches.length && <div className="p-12 text-center text-sm text-slate-500">{loading && !data ? 'Loading batches...' : error ? 'Batches unavailable. Refresh to retry.' : 'No batches found. Start a run from Scenario Run.'}</div>}
      {batches.map((batch) => <BatchItem key={batch.Id} batch={batch} />)}
      <div className="table-footer">{batches.length} batches<span>Active data refreshes automatically</span></div>
    </div>
  </>;
}

function BatchItem({ batch }: { batch: Batch }) {
  const [open, setOpen] = useState(false);
  return <details className="border-t border-slate-100" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer px-5 py-4">
      <div className="ml-2 inline-flex w-[calc(100%-24px)] flex-wrap items-center gap-4 align-middle">
        <span className="min-w-20 text-sm font-medium text-slate-700">Batch #{batch.Id}</span>
        <Badge status={batch.Status} /><span className="text-xs text-slate-500">{batch.NumberTask} tasks</span>
        <span className="ml-auto text-xs text-slate-400">Started {formatTime(batch.StratTime)}</span>
        <span className="text-xs text-slate-400">Ended {formatTime(batch.EndTime)}</span>
        <span className="font-mono text-xs text-slate-500">{runElapsed(batch)}</span>
      </div>
    </summary>
    {open && <BatchDetail id={batch.Id} />}
  </details>;
}

export function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get('scenariosId') || '';
  const [input, setInput] = useState(id);
  const path = `/api/scenario-runs/history${id ? `?scenariosId=${encodeURIComponent(id)}` : ''}`;
  const { data, error, loading, reload } = useResource<RunsResponse>(path, 3000);
  return <>
    <PageHeading title="History" description="An audit trail of scenario runs, timing, and captured output."><RefreshButton onClick={reload} loading={loading} /></PageHeading>
    <ErrorBanner message={error} />
    <div className="panel">
      <form className="toolbar" onSubmit={(event) => { event.preventDefault(); setParams(input ? { scenariosId: input } : {}); }}>
        <label className="flex flex-wrap items-center gap-3 text-xs text-slate-500">Database scenario ID<input className="input w-48" inputMode="numeric" pattern="[0-9]{1,9}" value={input} onChange={(event) => setInput(event.target.value)} placeholder="All scenarios" /></label>
        <div className="flex gap-2"><Button type="submit" variant="primary">Apply filter</Button><Button onClick={() => { setInput(''); setParams({}); }}>Clear</Button></div>
      </form>
      {loading && !data ? <p className="p-8 text-sm text-slate-400">Loading history...</p> : <RunTable runs={data?.runs || []} />}
      <div className="table-footer">{data?.runs.length ?? 0} runs<span>{id ? `Scenario #${id}` : 'All scenarios'}</span></div>
    </div>
  </>;
}

export function Logs() {
  const { state, busy, refresh, setError } = useRunner();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<LogEntry | null>(null);
  const filter = params.get('outcome') || 'All';
  const entries = [...(state?.logs || []), ...(state?.live_log ? [{ ...state.live_log, outcome: state.running ? 'RUNNING' : 'NOT SAVED' }] : [])];
  const logs = entries.filter((entry) => (filter === 'All' || entry.outcome === filter || ['RUNNING', 'NOT SAVED'].includes(entry.outcome)) &&
    `${entry.name} ${entry.command} ${entry.output}`.toLowerCase().includes(query.toLowerCase())).reverse();
  const selectedEntry = selected && (entries.find((entry) => entry.execution_id === selected.execution_id) || selected);
  return <>
    <PageHeading title="Execution logs" description="Every command, every result. Inspect the details behind your runs.">
      <RefreshButton loading={busy} onClick={() => { refresh().catch((error: unknown) => setError(errorMessage(error))); }} />
    </PageHeading>
    <div className="panel">
      <div className="toolbar">
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1" aria-label="Filter logs">
          {['All', 'SUCCESS', 'FAIL'].map((value) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setParams(value === 'All' ? {} : { outcome: value })}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${filter === value ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{value === 'SUCCESS' ? 'Success' : value === 'FAIL' ? 'Failed' : 'All logs'}</button>)}
        </div>
        <SearchInput value={query} onChange={setQuery} placeholder="Search logs..." />
      </div>
      <Table headers={['Scenario', 'Outcome', 'Executed at', 'Output preview', '']} empty={!logs.length}
        emptyTitle="No matching execution logs" emptyDescription="Run a trusted command to collect output, or change the current filter.">
        {logs.map((entry, i) => <tr key={entry.execution_id || i}>
          <td><div className="flex items-center gap-2"><Terminal size={15} className="shrink-0 text-slate-400" /><span className="max-w-56 truncate font-medium text-slate-700" title={entry.name}>{entry.name}</span></div></td>
          <td><Badge status={entry.outcome} /></td><td className="whitespace-nowrap text-xs">{formatTime(entry.timestamp)}</td>
          <td className="max-w-72 truncate font-mono text-xs" title={entry.output}>{entry.output || '-'}</td>
          <td><Button className="btn-small" onClick={() => setSelected(entry)}>Details</Button></td>
        </tr>)}
      </Table>
      <div className="table-footer">{logs.length} entries<span>Success: {state?.success ?? '-'} · Failed: {state?.fail ?? '-'}</span></div>
    </div>
    {selectedEntry && <Modal title="Execution details" onClose={() => setSelected(null)}>
      <div className="mb-5 flex items-center justify-between gap-4"><div><h3 className="text-sm font-semibold">{selectedEntry.name}</h3><p className="mt-1 text-xs text-slate-400">{formatTime(selectedEntry.timestamp)}</p></div><Badge status={selectedEntry.outcome} /></div>
      <h4 className="mb-2 text-xs font-semibold text-slate-500">COMMAND</h4><pre className="output mb-5">{selectedEntry.command}</pre>
      <h4 className="mb-2 text-xs font-semibold text-slate-500">OUTPUT</h4><pre className="output">{selectedEntry.output || 'No output captured.'}</pre>
    </Modal>}
  </>;
}

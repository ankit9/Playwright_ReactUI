import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Download, History, Terminal } from 'lucide-react';
import { useRunner } from '../state/RunnerContext';
import { useResource } from '../hooks/useResource';
import { downloadFile, errorMessage } from '../lib/api';
import type { Batch, BatchPage, BatchResponse, HistoryResultPage, LogEntry, PageSize, ScenarioRun, SortDirection, SortField } from '../types';
import { formatTime, runElapsed } from '../lib/format';
import { Badge, Button, ErrorBanner, Modal, PageHeading, Pagination, RefreshButton, SearchInput, SortHeader, Table } from '../components/UI';
import type { SortOptions } from '../components/UI';
import ReportButton from '../components/ReportButton';

function RunTable({ runs, sorting, showReports = true }: { runs: ScenarioRun[]; sorting?: SortOptions; showReports?: boolean }) {
  return <Table headers={['Run', 'Status', 'Start time', 'End time', 'Elapsed', 'Output', 'History', ...(showReports ? ['Report'] : [])]} empty={!runs.length}
    sorting={sorting ? { ...sorting, fields: { 0: 'id', 1: 'status', 2: 'start', 3: 'end', 4: 'elapsed' } } : undefined}
    emptyTitle="No runs recorded" emptyDescription="Scenario run history will appear after a tracked execution.">
    {runs.map((run) => <RunRow key={run.Id} run={run} showReport={showReports} />)}
  </Table>;
}

function RunRow({ run, showReport }: { run: ScenarioRun; showReport: boolean }) {
  const [open, setOpen] = useState(false);
  const outputId = useId();
  return <>
    <tr>
      <td className="font-medium">#{run.Id}</td><td><Badge status={run.Status} /></td>
      <td className="whitespace-nowrap text-xs">{formatTime(run.StartTime)}</td><td className="whitespace-nowrap text-xs">{formatTime(run.EndTime)}</td>
      <td className="font-mono text-xs">{runElapsed(run)}</td>
      <td>{run.Outputpreview ? <button type="button" className="text-xs text-indigo-600" aria-expanded={open}
        aria-controls={open ? outputId : undefined} aria-label={`Toggle output of run ${run.Id}`}
        onClick={() => setOpen(!open)}>{open ? 'Hide output' : 'Show output'}</button> : '-'}</td>
      <td>{run.ScenariosId != null ? <Link to={`/history?scenariosId=${run.ScenariosId}`} aria-label={`History of scenario ${run.ScenariosId}`} className="text-indigo-500"><History size={16} /></Link> : '-'}</td>
      {showReport && <td>{run.ReportPath ? <ReportButton id={run.Id} kind="run" path={run.ReportPath} /> : '-'}</td>}
    </tr>
    {open && run.Outputpreview && <tr><td colSpan={showReport ? 8 : 7}><pre id={outputId} className="output">{run.Outputpreview}</pre></td></tr>}
  </>;
}

function BatchDetail({ id }: { id: number }) {
  const { data, error, loading, reload } = useResource<BatchResponse>(`/api/scenario-batches/${id}`, 2500);
  return <div className="border-t border-slate-100 bg-slate-50/50 p-4">
    <ErrorBanner message={error || data?.warning} />
    {data ? <RunTable runs={data.batch.runs} showReports={false} /> : <div className="flex items-center justify-between p-4 text-xs text-slate-500">{loading ? 'Loading batch details...' : 'Could not load batch.'}<RefreshButton onClick={reload} loading={loading} /></div>}
  </div>;
}

export function Batches() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(25);
  const [sort, setSort] = useState<SortField>('id');
  const [direction, setDirection] = useState<SortDirection>('desc');
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort, direction, search: query });
  const { data, error, loading, reload } = useResource<BatchPage>(`/api/scenario-batches/page?${params}`, 3000);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState<Set<string>>(() => new Set());
  const batches = data?.batches || [];
  const sorting: SortOptions = { sort, direction, onChange: (field, order) => { setSort(field); setDirection(order); setPage(1); } };
  async function download(id?: number) {
    const key = id === undefined ? 'all' : String(id);
    if (downloading.has(key)) return;
    setDownloading((current) => new Set(current).add(key));
    setDownloadError('');
    try {
      await downloadFile(id === undefined ? '/api/scenario-batches/export' : `/api/scenario-batches/${id}/export`,
        id === undefined ? `scenario-batches-${new Date().toISOString().slice(0, 10)}.xlsx` : `scenario-batch-${id}.xlsx`);
    } catch (error) {
      setDownloadError(errorMessage(error));
    } finally {
      setDownloading((current) => { const next = new Set(current); next.delete(key); return next; });
    }
  }
  return <>
    <PageHeading title="Batches" description="Follow grouped scenario executions and open batch reports.">
      <Button icon={Download} disabled={downloading.has('all')} onClick={() => void download()}>
        {downloading.has('all') ? 'Exporting...' : 'Export Excel'}
      </Button>
      <RefreshButton onClick={reload} loading={loading} />
    </PageHeading>
    <ErrorBanner message={error || data?.warning} />
    <ErrorBanner message={downloadError} onDismiss={() => setDownloadError('')} />
    <div className="panel">
      <div className="toolbar">
        <SearchInput value={query} maxLength={200} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search batch ID or status..." />
      </div>
      <div className="overflow-x-auto"><div className="min-w-[1100px]">
        <div className="grid grid-cols-[minmax(160px,1fr)_100px_minmax(160px,1fr)_minmax(160px,1fr)_90px] gap-4 bg-slate-50/70 py-3 pr-64 pl-5 text-[10px] font-medium text-slate-400 uppercase">
          <span className="pl-6"><SortHeader label="Batch" field="id" {...sorting} /></span><SortHeader label="Status" field="status" {...sorting} />
          <SortHeader label="Start time" field="start" {...sorting} /><SortHeader label="End time" field="end" {...sorting} />
          <SortHeader label="Elapsed" field="elapsed" {...sorting} />
        </div>
        {!batches.length && <div className="p-12 text-center text-sm text-slate-500">{loading && !data ? 'Loading batches...' : error ? 'Batches unavailable. Refresh to retry.' : 'No batches found. Start a run from Scenario Run.'}</div>}
        {batches.map((batch) => <BatchItem key={batch.Id} batch={batch} downloading={downloading.has(String(batch.Id))} onDownload={() => void download(batch.Id)} />)}
      </div></div>
      <Pagination page={page} pageSize={pageSize} total={data?.total} loading={loading} onChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
    </div>
  </>;
}

function BatchItem({ batch, downloading, onDownload }: { batch: Batch; downloading: boolean; onDownload: () => void }) {
  const [open, setOpen] = useState(false);
  return <div className="relative border-t border-slate-100">
    <div className="absolute top-3 right-4 z-10 flex items-start gap-2">
      <ReportButton id={batch.Id} kind="batch" path={batch.ReportPath} />
      <Button className="btn-small" icon={Download} disabled={downloading}
        aria-label={`Download batch ${batch.Id} as Excel`} onClick={onDownload}>
        {downloading ? 'Exporting...' : 'Download'}
      </Button>
    </div>
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(160px,1fr)_100px_minmax(160px,1fr)_minmax(160px,1fr)_90px] items-center gap-4 py-4 pr-64 pl-5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2"><ChevronRight size={16} aria-hidden="true" className={`shrink-0 text-slate-400 ${open ? 'rotate-90' : ''}`} />
          <span className="text-sm font-medium text-slate-700">Batch #{batch.Id}</span><span className="text-xs text-slate-500">{batch.NumberTask} tasks</span></span>
        <span><Badge status={batch.Status} /></span>
        <span className="text-xs text-slate-400">{formatTime(batch.StratTime)}</span>
        <span className="text-xs text-slate-400">{formatTime(batch.EndTime)}</span>
        <span className="font-mono text-xs text-slate-500">{runElapsed(batch)}</span>
      </summary>
      {open && <BatchDetail id={batch.Id} />}
    </details>
  </div>;
}

export function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get('scenariosId') || '';
  const [input, setInput] = useState(id);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(25);
  const [sort, setSort] = useState<SortField>('id');
  const [direction, setDirection] = useState<SortDirection>('desc');
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort, direction });
  if (id) query.set('scenariosId', id);
  const { data, error, loading, reload } = useResource<HistoryResultPage>(`/api/scenario-runs/history/page?${query}`, 3000);
  return <>
    <PageHeading title="History" description="An audit trail of scenario runs, timing, and captured output."><RefreshButton onClick={reload} loading={loading} /></PageHeading>
    <ErrorBanner message={error} />
    <div className="panel">
      <form className="toolbar" onSubmit={(event) => { event.preventDefault(); setPage(1); setParams(input ? { scenariosId: input } : {}); }}>
        <label className="flex flex-wrap items-center gap-3 text-xs text-slate-500">Database scenario ID<input className="input w-48" inputMode="numeric" pattern="[0-9]{1,9}" value={input} onChange={(event) => setInput(event.target.value)} placeholder="All scenarios" /></label>
        <div className="flex gap-2"><Button type="submit" variant="primary">Apply filter</Button><Button onClick={() => { setInput(''); setPage(1); setParams({}); }}>Clear</Button></div>
      </form>
      {loading && !data ? <p className="p-8 text-sm text-slate-400">Loading history...</p> : <RunTable runs={data?.runs || []}
        sorting={{ sort, direction, onChange: (field, order) => { setSort(field); setDirection(order); setPage(1); } }} />}
      <Pagination page={page} pageSize={pageSize} total={data?.total} loading={loading} onChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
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

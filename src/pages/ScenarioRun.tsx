import { useState } from 'react';
import { ArrowLeft, Play, ShieldCheck } from 'lucide-react';
import { useRunner } from '../state/RunnerContext';
import { useResource } from '../hooks/useResource';
import type { Scenario, ScenarioRunPage, SortDirection, SortField } from '../types';
import { Button, Checkbox, ErrorBanner, PageHeading, RefreshButton, SearchInput, SortHeader } from '../components/UI';
import ScenarioTree from '../components/ScenarioTree';

export default function ScenarioRun() {
  const { disabled, busy, action } = useRunner();
  const [selected, setSelected] = useState(new Map<number, Scenario>());
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string | null>(null);
  const [sort, setSort] = useState<SortField>('id');
  const [direction, setDirection] = useState<SortDirection>('asc');
  const [selectionError, setSelectionError] = useState('');
  const [confirmation, setConfirmation] = useState<Scenario[] | null>(null);
  const params = new URLSearchParams({ unpaged: 'true', sort, direction, search: confirmation ? '' : query });
  const library = useResource<ScenarioRunPage>(`/api/scenario-run-list?${params}`);
  const rows = library.data?.scenarios || [];
  const modules = [...new Set([...rows.map((row) => row.Module || '(none)'), ...(moduleFilter === null ? [] : [moduleFilter])])].sort((a, b) => a.localeCompare(b));
  const visibleRows = moduleFilter === null ? rows : rows.filter((row) => (row.Module || '(none)') === moduleFilter);
  const selectedRows = [...selected.values()];
  const selectedIds = new Set(selected.keys());
  const visibleCount = visibleRows.filter((row) => selected.has(row.Id)).length;
  const blocked = disabled || library.loading || !!library.error;
  const sorting = { sort, direction, onChange: (field: SortField, order: SortDirection) => { setSort(field); setDirection(order); } };

  function toggle(items: Scenario[], checked: boolean) {
    const next = new Map(selected);
    items.forEach((row) => checked ? next.set(row.Id, row) : next.delete(row.Id));
    if (next.size > 1000) {
      setSelectionError('Select no more than 1,000 scenarios per run.');
      return;
    }
    setSelectionError('');
    setSelected(next);
  }

  if (confirmation) {
    const reviewed = confirmation.filter((row) => `${row.Priority} ${row.Module} ${row.ScenarioName} ${row.ScenarioId}`.toLowerCase().includes(query.toLowerCase()));
    return <>
    <PageHeading title="Confirm scenario run" description="Review your selection before executing commands on this computer.">
      <Button icon={ArrowLeft} disabled={busy} onClick={() => { setConfirmation(null); setQuery(''); }}>Back to selection</Button>
      <Button variant="primary" icon={Play} disabled={disabled} onClick={async () => {
        if (await action('/api/scenario-batches', 'POST', { ids: confirmation.map((row) => row.Id) })) {
          setConfirmation(null);
          setQuery('');
          await library.reload();
        }
      }}>Confirm run ({confirmation.length})</Button>
    </PageHeading>
    <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><ShieldCheck size={20} />Only run commands you trust. This creates a tracked batch and executes all {confirmation.length} selected scenarios, including any hidden by a filter.</div>
    <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
      Single and consecutive compatible Playwright scenarios use one command with <code>--project=chromium --headed --workers=1</code>.
      Other commands run separately. Results are tracked per scenario.
    </div>
    <div className="panel">
      <div className="toolbar"><SearchInput value={query} onChange={setQuery} placeholder="Filter selected scenarios..." /><span className="text-xs text-slate-500">{confirmation.length} scenarios will run</span></div>
      <ScenarioTree rows={reviewed} selected={new Set(confirmation.map((row) => row.Id))} query={query} readOnly />
    </div>
  </>;
  }

  return <>
    <PageHeading title="Scenario Run" description="Select by priority and module. Review your selection, then run.">
      <RefreshButton loading={library.loading} onClick={() => { library.reload(); }} />
      <Button variant="primary" icon={Play} disabled={blocked || !selectedRows.length} onClick={() => { setConfirmation(selectedRows.map((row) => ({ ...row }))); setQuery(''); }}>Review & run ({selectedRows.length})</Button>
    </PageHeading>
    <ErrorBanner message={library.error || library.data?.warning} />
    <ErrorBanner message={selectionError} onDismiss={() => setSelectionError('')} />
    <div className="panel">
      <div className="toolbar">
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Filter by module" className="input w-auto" value={moduleFilter === null ? '' : `module:${moduleFilter}`}
            onChange={(event) => setModuleFilter(event.target.value ? event.target.value.slice(7) : null)}>
            <option value="">All modules</option>
            {modules.map((module) => <option key={module} value={`module:${module}`}>{module}</option>)}
          </select>
          <span className="text-xs text-slate-500">{selectedRows.length} selected</span>
        </div>
        <SearchInput value={query} maxLength={200} onChange={setQuery} />
      </div>
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
        <Checkbox aria-label="Select all visible scenarios" disabled={blocked} checked={!!visibleRows.length && visibleCount === visibleRows.length} indeterminate={visibleCount > 0 && visibleCount < visibleRows.length} onChange={(event) => toggle(visibleRows, event.target.checked)} />
        <span className="text-xs text-slate-500">Select visible scenarios</span><span className="ml-auto text-[10px] text-slate-400">Priority / Module / Scenario</span>
      </div>
      <div className="overflow-x-auto"><div className="min-w-[980px]">
        <div className="scenario-run-grid bg-slate-50/70 px-5 py-3 text-[10px] font-medium text-slate-400 uppercase">
          <span className="pl-[6.625rem]">Scenario</span><SortHeader label="Status" field="status" {...sorting} />
          <SortHeader label="Start time" field="start" {...sorting} /><SortHeader label="End time" field="end" {...sorting} />
          <SortHeader label="Elapsed" field="elapsed" {...sorting} /><span>History</span>
        </div>
        {library.loading && !library.data ? <p className="p-8 text-sm text-slate-400">Loading scenario library...</p> : <ScenarioTree key={moduleFilter === null ? 'all' : `module:${moduleFilter}`} rows={visibleRows} selected={selectedIds} onToggle={toggle} runs={library.data?.runs} disabled={blocked} query={visibleRows.length ? '' : query || (moduleFilter === null ? '' : moduleFilter)} expandGroups={moduleFilter !== null} />}
      </div></div>
    </div>
  </>;
}

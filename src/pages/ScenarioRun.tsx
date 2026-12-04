import { useState } from 'react';
import { ArrowLeft, Play, ShieldCheck } from 'lucide-react';
import { useRunner } from '../state/RunnerContext';
import { useResource } from '../hooks/useResource';
import type { Scenario, ScenariosResponse, RunsResponse } from '../types';
import { Button, Checkbox, ErrorBanner, PageHeading, RefreshButton, SearchInput } from '../components/UI';
import ScenarioTree from '../components/ScenarioTree';

export default function ScenarioRun() {
  const library = useResource<ScenariosResponse>('/api/scenarios');
  const latest = useResource<RunsResponse>('/api/scenario-runs', 2000);
  const { disabled, busy, action } = useRunner();
  const [selected, setSelected] = useState(new Set<number>());
  const [query, setQuery] = useState('');
  const [confirmation, setConfirmation] = useState<Scenario[] | null>(null);
  const rows = library.data?.scenarios || [];
  const selectedRows = rows.filter((row) => selected.has(row.Id));
  const visible = rows.filter((row) => `${row.Priority} ${row.Module} ${row.ScenarioName} ${row.ScenarioId}`.toLowerCase().includes(query.toLowerCase()));
  const visibleCount = visible.filter((row) => selected.has(row.Id)).length;
  const blocked = disabled || library.loading || !!library.error;

  function toggle(items: Scenario[], checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      items.forEach((row) => checked ? next.add(row.Id) : next.delete(row.Id));
      return next;
    });
  }

  if (confirmation) return <>
    <PageHeading title="Confirm scenario run" description="Review your selection before executing commands on this computer.">
      <Button icon={ArrowLeft} disabled={busy} onClick={() => { setConfirmation(null); setQuery(''); }}>Back to selection</Button>
      <Button variant="primary" icon={Play} disabled={disabled} onClick={async () => {
        if (await action('/api/scenario-batches', 'POST', { ids: confirmation.map((row) => row.Id) })) {
          setConfirmation(null);
          setQuery('');
          await latest.reload();
        }
      }}>Confirm run ({confirmation.length})</Button>
    </PageHeading>
    <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"><ShieldCheck size={20} />Only run commands you trust. This creates a tracked batch and executes all {confirmation.length} selected scenarios, including any hidden by a filter.</div>
    <div className="panel">
      <div className="toolbar"><SearchInput value={query} onChange={setQuery} placeholder="Filter selected scenarios..." /><span className="text-xs text-slate-500">{confirmation.length} scenarios will run</span></div>
      <ScenarioTree rows={confirmation} selected={new Set(confirmation.map((row) => row.Id))} query={query} readOnly />
    </div>
  </>;

  return <>
    <PageHeading title="Scenario Run" description="Select by priority and module. Review your selection, then run.">
      <RefreshButton loading={library.loading} onClick={() => { library.reload(); latest.reload(); }} />
      <Button variant="primary" icon={Play} disabled={blocked || !selectedRows.length} onClick={() => { setConfirmation(selectedRows.map((row) => ({ ...row }))); setQuery(''); }}>Review & run ({selectedRows.length})</Button>
    </PageHeading>
    <ErrorBanner message={library.error || latest.error || latest.data?.warning} />
    <div className="panel">
      <div className="toolbar"><SearchInput value={query} onChange={setQuery} /><span className="text-xs text-slate-500">{selectedRows.length} of {rows.length} selected</span></div>
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
        <Checkbox aria-label="Select all visible scenarios" disabled={blocked} checked={!!visible.length && visibleCount === visible.length} indeterminate={visibleCount > 0 && visibleCount < visible.length} onChange={(event) => toggle(visible, event.target.checked)} />
        <span className="text-xs text-slate-500">Select visible scenarios</span><span className="ml-auto text-[10px] text-slate-400">Priority / Module / Scenario</span>
      </div>
      {library.loading && !library.data ? <p className="p-8 text-sm text-slate-400">Loading scenario library...</p> : <ScenarioTree rows={rows} selected={selected} onToggle={toggle} runs={latest.data?.runs} disabled={blocked} query={query} />}
    </div>
  </>;
}

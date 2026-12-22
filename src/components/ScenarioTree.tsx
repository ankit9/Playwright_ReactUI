import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { Scenario, ScenarioRun } from '../types';
import { ChevronRight, Folder, History } from 'lucide-react';
import { Badge, Checkbox, EmptyState } from './UI';
import { formatTime, groupScenarios, runElapsed } from '../lib/format';

interface SelectionProps {
  rows: Scenario[];
  selected: Set<number>;
  onToggle?: (rows: Scenario[], checked: boolean) => void;
  readOnly?: boolean;
  disabled?: boolean;
}

function Group({ label, rows, selected, onToggle, readOnly, disabled, expanded, depth = 0, children }: SelectionProps & { label: string; expanded?: boolean; depth?: number; children: ReactNode }) {
  const count = rows.filter((row) => selected.has(row.Id)).length;
  return <details open={readOnly || expanded} className="scenario-group">
    <summary className={`flex cursor-pointer items-center gap-3 bg-slate-50/80 py-3 pr-5 ${depth === 0 ? 'pl-5' : 'pl-16'}`}>
      <ChevronRight className="group-chevron text-slate-400" size={14} />
      <span onClick={(event) => event.stopPropagation()}>
        <Checkbox aria-label={`Select group ${label}`} checked={count === rows.length && !!count} indeterminate={count > 0 && count < rows.length}
          disabled={readOnly || disabled} onChange={(event) => onToggle?.(rows, event.target.checked)} />
      </span>
      <Folder size={15} className="text-indigo-400" /><span className="text-xs font-semibold text-slate-700">{label}</span>
      <span className="ml-auto rounded bg-white px-2 py-0.5 text-[10px] text-slate-400">{rows.length}</span>
    </summary>
    {children}
  </details>;
}

export default function ScenarioTree({ rows, selected, onToggle, runs = [], readOnly = false, disabled = false, query = '', expandGroups = false }: SelectionProps & { runs?: ScenarioRun[]; query?: string; expandGroups?: boolean }) {
  const visible = rows.filter((row) => `${row.Priority} ${row.Module} ${row.ScenarioName} ${row.ScenarioId}`.toLowerCase().includes(query.toLowerCase()));
  const latest = new Map(runs.map((run) => [run.ScenariosId, run]));
  if (!visible.length) return <EmptyState title="No scenarios to display" description={query ? 'Adjust your filters. Hidden selections are preserved.' : 'Add scenarios in the scenario library, then refresh.'} />;
  return <div>{[...groupScenarios(visible)].map(([priority, modules]) => <Group key={priority} label={priority} depth={0}
    rows={[...modules.values()].flat()} selected={selected} onToggle={onToggle} readOnly={readOnly} disabled={disabled} expanded={expandGroups}>
    <div className="relative before:pointer-events-none before:absolute before:inset-y-0 before:left-5 before:border-l before:border-slate-100">
      {[...modules].map(([module, scenarios]) => <Group key={module} label={module} depth={1} rows={scenarios} selected={selected} onToggle={onToggle} readOnly={readOnly} disabled={disabled} expanded={expandGroups}>
        {scenarios.map((row) => {
          const run = latest.get(row.Id);
          return <div key={row.Id} className="border-t border-slate-100 px-5 py-4">
            <div className={readOnly ? 'flex flex-wrap items-center gap-3' : 'scenario-run-grid items-center'}>
              <div className="flex min-w-0 flex-1 items-center gap-3 pl-20">
                <Checkbox aria-label={`Select ${row.ScenarioName}`} checked={selected.has(row.Id)} disabled={readOnly || disabled} onChange={(event) => onToggle?.([row], event.target.checked)} />
                <div className="min-w-0"><div className="text-xs font-medium text-slate-700" title={row.PlaywrightExecutionCommand || undefined}>{row.ScenarioName}</div><p className="mt-1 text-[10px] text-slate-400">{row.ScenarioId}</p></div>
              </div>
              {readOnly ? <p className="max-w-lg flex-1 text-xs leading-5 text-slate-500">{row.ScenarioDescription || 'No description'}</p> : <>
                <span><Badge status={run?.Status} /></span>
                <span className="text-[10px] text-slate-400">{formatTime(run?.StartTime)}</span>
                <span className="text-[10px] text-slate-400">{formatTime(run?.EndTime)}</span>
                <span className="font-mono text-xs text-slate-400">{run ? runElapsed(run) : '-'}</span>
                <Link to={`/history?scenariosId=${row.Id}`} aria-label={`History of ${row.ScenarioName}`} className="text-slate-400 hover:text-indigo-600"><History size={16} /></Link>
              </>}
            </div>
            {!readOnly && run?.Outputpreview && <details className="mt-3 ml-[6.625rem]"><summary className="cursor-pointer text-xs font-medium text-indigo-600">View output</summary><pre className="output mt-3">{run.Outputpreview}</pre></details>}
          </div>;
        })}
      </Group>)}
    </div>
  </Group>)}</div>;
}

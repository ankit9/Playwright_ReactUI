import type { Batch, Scenario, ScenarioRun } from '../types';

export function formatTime(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString();
}

export function formatElapsed(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(Number(seconds))) return '-';
  const total = Math.max(0, Math.floor(Number(seconds)));
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((part) => String(part).padStart(2, '0')).join(':');
}

export function runElapsed(run: ScenarioRun | Batch): string {
  if ('StratTime' in run) {
    if (!run.StratTime) return '-';
    const end = run.EndTime ? Date.parse(run.EndTime) : run.Status === 'Running' ? Date.now() : NaN;
    return formatElapsed((end - Date.parse(run.StratTime)) / 1000);
  }
  if (run.Status === 'Running' && run.StartTime) {
    return formatElapsed((Date.now() - Date.parse(run.StartTime)) / 1000);
  }
  if (run.ElapsedSeconds != null) return formatElapsed(run.ElapsedSeconds);
  return '-';
}

export function groupScenarios(rows: Scenario[]): Map<string, Map<string, Scenario[]>> {
  const groups = new Map<string, Map<string, Scenario[]>>();
  for (const row of rows) {
    const priority = row.Priority || '(none)';
    const module = row.Module || '(none)';
    let modules = groups.get(priority);
    if (!modules) {
      modules = new Map();
      groups.set(priority, modules);
    }
    if (!modules.has(module)) modules.set(module, []);
    modules.get(module)?.push(row);
  }
  return groups;
}

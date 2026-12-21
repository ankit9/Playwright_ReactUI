import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { useResource } from '../hooks/useResource';
import { useRunner } from '../state/RunnerContext';
import { useAuth } from '../state/AuthContext';
import { api } from '../lib/api';
import type { Scenario, ScenariosResponse, UploadResponse } from '../types';
import { Button, Checkbox, ConfirmDialog, ErrorBanner, PageHeading, RefreshButton, SearchInput, Table } from '../components/UI';
import RecordForm from '../components/RecordForm';
import UploadButton from '../components/UploadButton';

export default function Scenarios() {
  const { data, error, loading, reload } = useResource<ScenariosResponse>('/api/scenarios');
  const { disabled, busy, action, perform, setError, error: actionError } = useRunner();
  const { session } = useAuth();
  const navigate = useNavigate();
  const actor = session?.user.email ?? '';
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(new Set<number>());
  const [editor, setEditor] = useState<Partial<Scenario> | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  const rows = data?.scenarios || [];
  const visible = rows.filter((row) => `${row.Priority} ${row.Module} ${row.ScenarioName} ${row.ScenarioId}`.toLowerCase().includes(query.toLowerCase()));
  const selectedRows = rows.filter((row) => selected.has(row.Id));
  const count = visible.filter((row) => selected.has(row.Id)).length;
  const readOnly = disabled || loading || !!error;

  function requireActor() {
    if (actor.trim()) return true;
    setError('Sign in again before changing SQL scenarios.');
    return false;
  }
  function toggle(ids: number[], checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      ids.forEach((id) => checked ? next.add(id) : next.delete(id));
      return next;
    });
  }
  async function afterSave() {
    setEditor(null);
    setDeleting(false);
    setSelected(new Set());
    await reload();
  }

  return <>
    <PageHeading title="Scenarios" description="Your SQL-backed library of Playwright test scenarios.">
      <RefreshButton onClick={reload} loading={loading} />
      <Button variant="primary" icon={Plus} disabled={readOnly} onClick={() => { if (requireActor()) setEditor({}); }}>Add scenario</Button>
    </PageHeading>
    <ErrorBanner message={error} />
    {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    <div className="panel mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
      <div><h2 className="text-sm font-semibold">Database changes</h2><p className="mt-1 text-xs text-slate-400">Your signed-in email is recorded with additions, edits, uploads, and soft-deletes.</p></div>
      <div className="min-w-52 text-xs font-medium text-slate-500">Email<p className="mt-1 text-sm text-slate-700">{actor}</p></div>
    </div>
    <div className="panel">
      <div className="toolbar"><SearchInput value={query} onChange={setQuery} />
        <div className="flex flex-wrap gap-2">
          <UploadButton disabled={readOnly} onUpload={async (file) => {
            if (!requireActor()) return;
            const body = new FormData();
            body.append('file', file);
            body.append('actor', actor.trim());
            if (await perform(async () => {
              const result = await api<UploadResponse>('/api/scenarios/upload', { method: 'POST', body });
              setNotice(`Inserted ${result.inserted} scenario(s); skipped ${result.skipped} duplicate(s).`);
            })) await afterSave();
          }} />
          <Button icon={Pencil} disabled={readOnly || selectedRows.length !== 1} onClick={() => { if (requireActor()) setEditor(selectedRows[0]); }}>Edit</Button>
          <Button icon={Trash2} disabled={readOnly || !selectedRows.length} onClick={() => { if (requireActor()) setDeleting(true); }}>Delete</Button>
          {session?.user.role === 'Admin' && <Button icon={ArrowRight} disabled={readOnly || !selectedRows.length} onClick={async () => {
            if (await action('/api/scenarios/import', 'POST', { ids: selectedRows.map((row) => row.Id) })) navigate('/excel');
          }}>Add to Excel</Button>}
        </div>
      </div>
      <Table headers={[
        <Checkbox aria-label="Select visible scenarios" checked={!!visible.length && count === visible.length} indeterminate={count > 0 && count < visible.length} disabled={readOnly} onChange={(event) => toggle(visible.map((row) => row.Id), event.target.checked)} />,
        'Priority', 'Module', 'Scenario', 'Execution command', 'Description', 'Created by',
      ]} empty={!visible.length} emptyTitle={loading ? 'Loading scenarios...' : error ? 'Scenarios unavailable' : 'No scenarios found'}
        emptyDescription={error ? 'Check the SQL connection, then refresh to retry.' : 'Add scenarios or import a scenario workbook to get started.'}>
        {visible.map((row) => <tr key={row.Id} className={selected.has(row.Id) ? 'row-selected' : ''}>
          <td><Checkbox aria-label={`Select ${row.ScenarioName}`} checked={selected.has(row.Id)} disabled={readOnly} onChange={(event) => toggle([row.Id], event.target.checked)} /></td>
          <td><span className="priority">{row.Priority || '-'}</span></td><td>{row.Module}</td>
          <td><div className="max-w-64 truncate font-medium text-slate-700" title={row.ScenarioName}>{row.ScenarioName}</div><div className="mt-1 text-[10px] text-slate-400">{row.ScenarioId} · #{row.Id}</div></td>
          <td className="max-w-64 truncate font-mono text-xs" title={row.PlaywrightExecutionCommand || undefined}>{row.PlaywrightExecutionCommand}</td>
          <td className="max-w-64 truncate" title={row.ScenarioDescription || undefined}>{row.ScenarioDescription || '-'}</td><td>{row.CreatedBy || '-'}</td>
        </tr>)}
      </Table>
      <div className="table-footer">{visible.length} of {rows.length} scenarios<span>{selectedRows.length} selected</span></div>
    </div>
    {editor && <RecordForm scenario editing={!!editor.Id} initial={{
      priority: editor.Priority || '',
      module: editor.Module || '',
      scenario_id: editor.ScenarioId || '',
      name: editor.ScenarioName || '',
      command: editor.PlaywrightExecutionCommand || '',
      scenario_description: editor.ScenarioDescription || '',
    }} busy={busy} saveError={actionError} onClose={() => setEditor(null)} onSave={async ({ name, ...values }) => {
      if (!requireActor()) return;
      if (await action(editor.Id ? `/api/scenarios/${editor.Id}` : '/api/scenarios', editor.Id ? 'PUT' : 'POST', { ...values, scenario_name: name, actor: actor.trim() })) await afterSave();
    }} />}
    {deleting && <ConfirmDialog title="Soft-delete scenarios?" description={`${selectedRows.length} scenario(s) will be removed from the active library. Existing run history is retained.`} destructive busy={busy} error={actionError} onClose={() => setDeleting(false)} onConfirm={async () => {
      if (!requireActor()) return;
      if (await action('/api/scenarios/delete', 'POST', { ids: selectedRows.map((row) => row.Id), actor: actor.trim() })) await afterSave();
    }} />}
  </>;
}

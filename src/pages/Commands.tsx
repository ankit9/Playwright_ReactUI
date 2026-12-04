import { useState } from 'react';
import { CheckSquare, Download, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useRunner } from '../state/RunnerContext';
import { api, errorMessage, exportCommands } from '../lib/api';
import type { CommandRow } from '../types';
import { formatElapsed, formatTime } from '../lib/format';
import { Badge, Button, Checkbox, ConfirmDialog, PageHeading, RefreshButton, SearchInput, Table } from '../components/UI';
import RecordForm from '../components/RecordForm';
import UploadButton from '../components/UploadButton';

export default function Commands() {
  const { state, disabled, busy, action, perform, refresh, setError, error } = useRunner();
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Partial<CommandRow> | null>(null);
  const [confirm, setConfirm] = useState<'upload' | 'delete' | 'run' | ''>('');
  const rows = state?.rows || [];
  const visible = rows.filter((row) => `${row.name} ${row.scenario_id} ${row.priority} ${row.scenario_description}`.toLowerCase().includes(query.toLowerCase()));
  const checked = rows.filter((row) => row.checked);

  async function upload(file: File) {
    const body = new FormData();
    body.append('file', file);
    await perform(() => api('/api/upload', { method: 'POST', body }));
    setConfirm('');
  }
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  return <>
    <PageHeading title="Excel commands" description="Import, organize, and execute your command workbook.">
      <RefreshButton loading={busy} onClick={() => { refresh().catch((error: unknown) => setError(errorMessage(error))); }} />
      <Button icon={Plus} variant="primary" disabled={disabled} onClick={() => setEditor({})}>Add command</Button>
    </PageHeading>
    <div className="panel">
      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="Search commands..." />
        <div className="flex flex-wrap gap-2">
          <UploadButton disabled={disabled} onUpload={(file) => { setPendingFile(file); setConfirm('upload'); }} />
          <Button icon={Download} disabled={!state || busy} onClick={() => { exportCommands().catch((error: unknown) => setError(errorMessage(error))); }}>Export</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button className="btn-small" icon={CheckSquare} disabled={disabled || !rows.length} onClick={() => action('/api/check', 'POST', { checked: checked.length !== rows.length })}>
            {rows.length && checked.length === rows.length ? 'Clear checks' : 'Check all'}
          </Button>
          <Button className="btn-small" icon={Trash2} disabled={disabled || !checked.length} onClick={() => setConfirm('delete')}>Delete checked</Button>
          <span className="ml-1 text-xs text-slate-400">{checked.length} checked</span>
        </div>
        <Button variant="primary" icon={Play} disabled={disabled || !checked.length} onClick={() => setConfirm('run')}>Run checked</Button>
      </div>
      <Table headers={['', 'Scenario', 'Description', 'Priority', 'Status', 'Start time', 'End time', 'Elapsed', '']} empty={!visible.length}
        emptyTitle={query ? 'No matching commands' : 'Your command table is empty'} emptyDescription={query ? 'Try another search.' : 'Upload an Excel workbook, add a command, or import from Scenarios.'}>
        {visible.map((row) => <tr key={row.id} className={row.checked ? 'row-selected' : ''}>
          <td><Checkbox aria-label={`Check ${row.name}`} checked={row.checked} disabled={disabled} onChange={(event) => action(`/api/rows/${row.id}`, 'PATCH', { checked: event.target.checked })} /></td>
          <td><div className="max-w-64 truncate font-medium text-slate-700" title={row.command}>{row.name}</div><div className="mt-1 text-[10px] text-slate-400">{row.scenario_id}</div></td>
          <td className="max-w-52 truncate" title={row.scenario_description}>{row.scenario_description || '-'}</td>
          <td><span className="priority">{row.priority || '-'}</span></td><td><Badge status={row.status} /></td>
          <td className="whitespace-nowrap text-xs">{formatTime(row.started_at)}</td><td className="whitespace-nowrap text-xs">{formatTime(row.finished_at)}</td>
          <td className="font-mono text-xs">{formatElapsed(row.duration_seconds)}</td>
          <td><Button className="btn-small" icon={Pencil} disabled={disabled} aria-label={`Edit ${row.name}`} onClick={() => setEditor(row)} /></td>
        </tr>)}
      </Table>
      <div className="table-footer">{visible.length} of {rows.length} commands <span>Export before stopping the backend. Rows are held in memory.</span></div>
    </div>
    {editor && <RecordForm initial={editor} editing={!!editor.id} busy={busy} saveError={error} onClose={() => setEditor(null)} onSave={async (data) => {
      if (await action(editor.id ? `/api/rows/${editor.id}` : '/api/rows', editor.id ? 'PATCH' : 'POST', data)) setEditor(null);
    }} />}
    {confirm && <ConfirmDialog title={confirm === 'run' ? 'Run checked commands?' : confirm === 'upload' ? 'Replace the command table?' : 'Delete checked commands?'}
      description={confirm === 'run' ? `${checked.length} command(s) will execute on this computer. Only continue if you trust every command.`
        : confirm === 'upload' ? `Uploading ${pendingFile?.name} replaces the current table. Export any unsaved rows first.` : `Delete ${checked.length} checked command(s) from memory? This cannot be undone.`}
      destructive={confirm !== 'run'} busy={busy} error={error} onClose={() => setConfirm('')} onConfirm={async () => {
        if (confirm === 'upload' && pendingFile) await upload(pendingFile);
        else if (await action(confirm === 'run' ? '/api/run' : '/api/rows', confirm === 'run' ? 'POST' : 'DELETE')) setConfirm('');
      }} />}
  </>;
}

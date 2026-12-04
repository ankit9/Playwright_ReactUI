import { useState } from 'react';
import type { FormEvent } from 'react';
import type { RecordValues } from '../types';
import { Button, ErrorBanner, Modal } from './UI';

export default function RecordForm({ initial = {}, editing = false, scenario = false, onSave, onClose, busy, saveError }: {
  initial?: Partial<RecordValues>; editing?: boolean; scenario?: boolean;
  onSave: (values: RecordValues) => Promise<void>; onClose: () => void; busy: boolean; saveError?: string;
}) {
  const [values, setValues] = useState<RecordValues>({
    priority: initial.priority ?? '',
    module: initial.module ?? '',
    scenario_id: initial.scenario_id ?? '',
    name: initial.name ?? '',
    command: initial.command ?? '',
    scenario_description: initial.scenario_description ?? '',
  });
  const [error, setError] = useState('');
  const fields: [keyof RecordValues, string, boolean][] = [
    ['priority', 'Priority', !scenario],
    ['scenario_id', 'Scenario Id', !scenario],
    ['name', 'Scenario name', true],
    ['command', 'Playwright execution command', !scenario],
    ['scenario_description', 'Scenario description', false],
  ];
  if (scenario) fields.splice(1, 0, ['module', 'Module', true]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = { ...values };
    for (const [key] of fields) data[key] = data[key].trim();
    for (const [key, label, required] of fields) {
      if (required && !data[key]) {
        setError(`${label} is required.`);
        return;
      }
    }
    await onSave(data);
  }

  return <Modal title={`${editing ? 'Edit' : 'Add'} ${scenario ? 'scenario' : 'command'}`} onClose={onClose}>
    <form onSubmit={submit}>
      <ErrorBanner message={error || saveError} />
      <div className="space-y-4">
        {fields.map(([key, label, required]) => <label key={key} className="block text-xs font-medium text-slate-600">
          {label}{required && <span className="text-rose-500"> *</span>}
          {['command', 'scenario_description'].includes(key)
            ? <textarea className={`input mt-1.5 ${key === 'command' ? 'font-mono text-xs' : ''}`} rows={key === 'command' ? 3 : 2}
              required={required} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
            : <input className="input mt-1.5" required={required} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />}
        </label>)}
      </div>
      <p className="mt-4 text-xs leading-5 text-amber-700">Commands execute on this computer with the backend user&apos;s permissions.</p>
      <div className="mt-6 flex justify-end gap-2"><Button disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</Button></div>
    </form>
  </Modal>;
}

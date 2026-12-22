import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RunnerProvider } from '../state/RunnerContext';
import type { RunnerState, Scenario } from '../types';
import ScenarioRun from './ScenarioRun';
import { api } from '../lib/api';

vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  api: vi.fn(),
}));

const scenarios: Scenario[] = [1, 2].map((id) => ({
  Id: id, Priority: 'High', Module: 'Finance',
  ScenarioName: id === 1 ? 'Alpha test' : 'Beta test',
  ScenarioId: `SC-${id}`, PlaywrightExecutionCommand: 'trusted-test-command',
  ScenarioDescription: `Description ${id}`, CreatedBy: 'Test actor',
}));
const state: RunnerState = {
  rows: [], logs: [], live_log: null, running: false, stopping: false,
  success: 0, fail: 0, message: 'Ready',
};

function setup(library: Scenario[] = scenarios) {
  vi.mocked(api).mockImplementation(async (path) => {
    if (path.startsWith('/api/scenario-run-list?')) {
      const params = new URL(path, 'http://localhost').searchParams;
      const search = (params.get('search') || '').toLowerCase();
      const filtered = library.filter((row) => `${row.Priority} ${row.Module} ${row.ScenarioName} ${row.ScenarioId}`.toLowerCase().includes(search));
      return { scenarios: params.get('unpaged') === 'true' ? filtered : filtered.slice(0, 25), runs: [], total: filtered.length };
    }
    switch (path) {
      case '/api/state': return state;
      case '/api/scenario-batches': return { ok: true, batchId: 7, started: 2 };
      default: throw new Error(`Unexpected request: ${path}`);
    }
  });
  render(<MemoryRouter><RunnerProvider><ScenarioRun /></RunnerProvider></MemoryRouter>);
  return userEvent.setup();
}

describe('scenario selection and confirmation', () => {
  it('filters by distinct modules and preserves selections outside the filter', async () => {
    const user = setup([
      scenarios[0],
      { ...scenarios[1], Module: 'Sales' },
      { ...scenarios[0], Id: 3, Priority: 'Low', ScenarioName: 'Gamma test', ScenarioId: 'SC-3' },
    ]);
    await waitFor(() => expect(screen.getByLabelText('Select all visible scenarios')).toBeEnabled());
    const filter = screen.getByRole('combobox', { name: 'Filter by module' });
    expect(screen.getAllByRole('option', { name: 'Finance' })).toHaveLength(1);
    await user.selectOptions(filter, 'module:Finance');
    expect(screen.getByLabelText('Select Alpha test')).toBeVisible();
    expect(screen.getByLabelText('Select Gamma test')).toBeVisible();
    expect(screen.queryByLabelText('Select Beta test')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Select all visible scenarios'));
    expect(screen.getByRole('button', { name: 'Review & run (2)' })).toBeEnabled();
    await user.click(screen.getByText('High', { selector: 'span' }));
    expect(screen.getByLabelText('Select Alpha test')).not.toBeVisible();
    await user.selectOptions(filter, 'module:Sales');
    expect(screen.getByLabelText('Select Beta test')).toBeVisible();
    expect(screen.getByLabelText('Select all visible scenarios')).not.toBeChecked();
    await user.click(screen.getByLabelText('Select all visible scenarios'));
    await user.selectOptions(filter, '');
    expect(screen.getByLabelText('Select Alpha test')).toBeChecked();
    expect(screen.getByLabelText('Select Beta test')).toBeChecked();
    expect(screen.getByLabelText('Select Gamma test')).toBeChecked();
    expect(screen.getByRole('button', { name: 'Review & run (3)' })).toBeEnabled();
  });

  it('combines the module filter with search without losing the selected filter', async () => {
    const user = setup([scenarios[0], { ...scenarios[1], Module: 'Sales' }]);
    await waitFor(() => expect(screen.getByLabelText('Select all visible scenarios')).toBeEnabled());
    const filter = screen.getByRole('combobox', { name: 'Filter by module' });
    await user.selectOptions(filter, 'module:Sales');
    await user.type(screen.getByRole('searchbox'), 'Alpha');
    await waitFor(() => expect(screen.getByText('No scenarios to display')).toBeInTheDocument());
    expect(filter).toHaveValue('module:Sales');
    await user.selectOptions(filter, '');
    expect(screen.getByLabelText('Select Alpha test')).toBeInTheDocument();
    expect(screen.queryByLabelText('Select Beta test')).not.toBeInTheDocument();
  });

  it('starts with collapsed groups and lets users expand and select scenarios', async () => {
    const user = setup();
    const priority = await screen.findByText('High');
    const module = screen.getByText('Finance', { selector: 'span' });
    const scenario = screen.getByLabelText('Select Alpha test');
    expect(priority.closest('details')).not.toHaveAttribute('open');
    expect(module.closest('details')).not.toHaveAttribute('open');
    expect(scenario).not.toBeVisible();
    await user.click(priority);
    expect(module).toBeVisible();
    expect(scenario).not.toBeVisible();
    await user.click(module);
    expect(scenario).toBeVisible();
    await waitFor(() => expect(scenario).toBeEnabled());
    await user.click(scenario);
    expect(scenario).toBeChecked();
    expect(scenario).toBeVisible();
  });

  it('preserves hidden selections and submits the complete reviewed set only on confirmation', async () => {
    const user = setup();
    await waitFor(() => expect(screen.getByLabelText('Select Alpha test')).toBeEnabled());
    await user.click(screen.getByLabelText('Select all visible scenarios'));
    await user.type(screen.getByRole('searchbox'), 'Alpha');
    expect(screen.queryByLabelText('Select Beta test')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review & run (2)' }));
    expect(screen.getByText('Confirm scenario run')).toBeInTheDocument();
    expect(screen.getByText('--project=chromium --headed --workers=1')).toBeInTheDocument();
    expect(screen.getByLabelText('Select Beta test')).toBeChecked();
    expect(screen.getByLabelText('Select Beta test')).toBeDisabled();
    expect(vi.mocked(api).mock.calls.some(([path]) => path === '/api/scenario-batches')).toBe(false);
    await user.type(screen.getByRole('searchbox'), 'Alpha');
    await user.click(screen.getByRole('button', { name: 'Confirm run (2)' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/scenario-batches', {
      method: 'POST', body: { ids: [1, 2] },
    }));
  });

  it('returns from review without running and preserves selected scenarios', async () => {
    const user = setup();
    await waitFor(() => expect(screen.getByLabelText('Select Alpha test')).toBeEnabled());
    await user.click(screen.getByText('High'));
    await user.click(screen.getByText('Finance', { selector: 'span' }));
    await user.click(screen.getByLabelText('Select Alpha test'));
    await user.click(screen.getByRole('button', { name: 'Review & run (1)' }));
    expect(screen.getByText('--project=chromium --headed --workers=1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to selection' }));
    expect(screen.getByLabelText('Select Alpha test')).toBeChecked();
    expect(screen.getByLabelText('Select Beta test')).not.toBeChecked();
    expect(vi.mocked(api).mock.calls.some(([path]) => path === '/api/scenario-batches')).toBe(false);
  });

  it('shows all scenarios and all reviewed selections without pagination while preserving sorting', async () => {
    const library = Array.from({ length: 101 }, (_, index) => ({
      ...scenarios[0], Id: index + 1, ScenarioName: `Scenario ${index + 1}`, ScenarioId: `SC-${index + 1}`,
    }));
    const user = setup(library);
    await screen.findByLabelText('Select Scenario 101');
    expect(api).toHaveBeenCalledWith(expect.stringContaining('unpaged=true'));
    expect(screen.queryByLabelText('Rows per page')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    for (const [label, field] of [['Status', 'status'], ['Start time', 'start'], ['End time', 'end'], ['Elapsed', 'elapsed']]) {
      await user.click(screen.getByRole('button', { name: `Sort by ${label}` }));
      await waitFor(() => expect(api).toHaveBeenCalledWith(expect.stringContaining(`sort=${field}`)));
    }
    await waitFor(() => expect(screen.getByLabelText('Select all visible scenarios')).toBeEnabled());
    await user.click(screen.getByLabelText('Select all visible scenarios'));
    await user.click(screen.getByRole('button', { name: 'Review & run (101)' }));
    expect(screen.getByLabelText('Select Scenario 1')).toBeChecked();
    expect(screen.getByLabelText('Select Scenario 101')).toBeChecked();
    expect(screen.queryByLabelText('Rows per page')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm run (101)' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/scenario-batches', {
      method: 'POST', body: { ids: library.map((row) => row.Id) },
    }));
  }, 20000);
});

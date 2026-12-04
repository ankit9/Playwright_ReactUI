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

function setup() {
  vi.mocked(api).mockImplementation(async (path) => {
    switch (path) {
      case '/api/state': return state;
      case '/api/scenarios': return { scenarios };
      case '/api/scenario-runs': return { runs: [] };
      case '/api/scenario-batches': return { ok: true, batchId: 7, started: 2 };
      default: throw new Error(`Unexpected request: ${path}`);
    }
  });
  render(<MemoryRouter><RunnerProvider><ScenarioRun /></RunnerProvider></MemoryRouter>);
  return userEvent.setup();
}

describe('scenario selection and confirmation', () => {
  it('preserves hidden selections and submits the complete reviewed set only on confirmation', async () => {
    const user = setup();
    await waitFor(() => expect(screen.getByLabelText('Select Alpha test')).toBeEnabled());
    await user.click(screen.getByLabelText('Select all visible scenarios'));
    await user.type(screen.getByRole('searchbox'), 'Alpha');
    expect(screen.queryByLabelText('Select Beta test')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Review & run (2)' }));
    expect(screen.getByText('Confirm scenario run')).toBeInTheDocument();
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
    await user.click(screen.getByLabelText('Select Alpha test'));
    await user.click(screen.getByRole('button', { name: 'Review & run (1)' }));
    await user.click(screen.getByRole('button', { name: 'Back to selection' }));
    expect(screen.getByLabelText('Select Alpha test')).toBeChecked();
    expect(screen.getByLabelText('Select Beta test')).not.toBeChecked();
    expect(vi.mocked(api).mock.calls.some(([path]) => path === '/api/scenario-batches')).toBe(false);
  });
});

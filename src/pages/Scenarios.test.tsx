import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { api } from '../lib/api';
import { useAuth } from '../state/AuthContext';
import { RunnerProvider } from '../state/RunnerContext';
import type { RunnerState, Scenario } from '../types';
import Scenarios from './Scenarios';

vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  api: vi.fn(),
}));
vi.mock('../state/AuthContext', () => ({ useAuth: vi.fn() }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false; };
});

const email = 'signed-in@example.com';
const scenario: Scenario = {
  Id: 1, Priority: 'P1', Module: 'General', ScenarioName: 'Existing scenario',
  ScenarioId: 'S1', PlaywrightExecutionCommand: 'echo test',
  ScenarioDescription: '', CreatedBy: 'Original actor',
};
const state: RunnerState = {
  rows: [], logs: [], live_log: null, running: false, stopping: false,
  success: 0, fail: 0, message: 'Ready',
};

function setup(role: 'User' | 'Admin' = 'User') {
  vi.mocked(useAuth).mockReturnValue({
    session: {
      token: 'test-token',
      user: { id: 1, first_name: 'Test', last_name: 'User', email, role, is_active: true },
    },
    sessionError: '', login: vi.fn(), logout: vi.fn(),
  });
  vi.mocked(api).mockImplementation(async (path) => {
    switch (path) {
      case '/api/state': return state;
      case '/api/scenarios': return { scenarios: [scenario] };
      case '/api/scenarios/1':
      case '/api/scenarios/delete': return { ok: true };
      case '/api/scenarios/upload': return { inserted: 1, skipped: 0 };
      default: throw new Error(`Unexpected request: ${path}`);
    }
  });
  render(<MemoryRouter><RunnerProvider><Scenarios /></RunnerProvider></MemoryRouter>);
  return userEvent.setup();
}

describe('scenario audit email', () => {
  it('hides execution commands in the table but preserves them when editing', async () => {
    const user = setup();
    await screen.findByLabelText('Select Existing scenario');
    expect(screen.queryByRole('columnheader', { name: 'Execution command' })).not.toBeInTheDocument();
    expect(screen.queryByText('echo test')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Select Existing scenario')).toBeEnabled());
    await user.click(screen.getByLabelText('Select Existing scenario'));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('textbox', { name: 'Playwright execution command' })).toHaveValue('echo test');
  });

  it('only offers adding scenarios to Excel to Admins', async () => {
    const user = setup('Admin');
    await screen.findByLabelText('Select Existing scenario');
    await user.click(screen.getByLabelText('Select Existing scenario'));
    expect(screen.getByRole('button', { name: 'Add to Excel' })).toBeEnabled();
  });

  it('uses the signed-in email without a name textbox for additions and edits', async () => {
    const user = setup();
    expect(screen.queryByRole('button', { name: 'Add to Excel' })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Enter your name')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add scenario' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Add scenario' }));
    await user.type(screen.getByRole('textbox', { name: /Module/ }), 'General');
    await user.type(screen.getByRole('textbox', { name: /Scenario name/ }), 'New scenario');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/scenarios', {
      method: 'POST', body: expect.objectContaining({ scenario_name: 'New scenario', actor: email }),
    }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByLabelText('Select Existing scenario'));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/scenarios/1', {
      method: 'PUT', body: expect.objectContaining({ actor: email }),
    }));
  });

  it('uses the same signed-in email for workbook uploads and soft-deletes', async () => {
    const user = setup();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Upload Excel' })).toBeEnabled());
    await user.upload(screen.getByLabelText('Upload Excel'), new File(['workbook'], 'scenarios.xlsx'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/scenarios/upload', {
      method: 'POST', body: expect.any(FormData),
    }));
    const body = vi.mocked(api).mock.calls.find(([path]) => path === '/api/scenarios/upload')?.[1]?.body;
    if (!(body instanceof FormData)) throw new Error('Expected a multipart workbook upload');
    expect(body.get('actor')).toBe(email);
    await waitFor(() => expect(screen.getByLabelText('Select Existing scenario')).toBeEnabled());
    await user.click(screen.getByLabelText('Select Existing scenario'));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/scenarios/delete', {
      method: 'POST', body: { ids: [1], actor: email },
    }));
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { api, downloadFile } from '../lib/api';
import { Pagination } from '../components/UI';
import { Batches, HistoryPage } from './Execution';

vi.mock('../lib/api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/api')>(),
  api: vi.fn(),
  downloadFile: vi.fn(),
}));

describe('batch downloads', () => {
  it('moves back to the last page when the total shrinks', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Pagination page={3} pageSize={100} total={250} loading={false} onChange={onChange} onPageSizeChange={vi.fn()} />);
    rerender(<Pagination page={3} pageSize={100} total={150} loading={false} onChange={onChange} onPageSizeChange={vi.fn()} />);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(2));
  });

  it('exports all batches regardless of search and downloads a single batch without expanding it', async () => {
    const batches = [
      { Id: 42, NumberTask: 1, Status: 'Complete', StratTime: null, EndTime: null },
      { Id: 43, NumberTask: 1, Status: 'Complete', StratTime: null, EndTime: null },
    ];
    vi.mocked(api).mockImplementation(async (path) => {
      const search = new URL(path, 'http://localhost').searchParams.get('search') || '';
      const filtered = batches.filter((batch) => `${batch.Id} ${batch.Status}`.toLowerCase().includes(search.toLowerCase()));
      return { batches: filtered, total: filtered.length };
    });
    vi.mocked(downloadFile).mockResolvedValue();
    const user = userEvent.setup();
    render(<MemoryRouter><Batches /></MemoryRouter>);
    await screen.findByText('Batch #42');
    await user.type(screen.getByRole('searchbox'), '42');
    expect(screen.queryByText('Batch #43')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Export Excel' }));
    expect(downloadFile).toHaveBeenCalledWith('/api/scenario-batches/export', expect.stringMatching(/^scenario-batches-\d{4}-\d{2}-\d{2}\.xlsx$/));
    await user.click(screen.getByRole('button', { name: 'Download batch 42 as Excel' }));
    expect(downloadFile).toHaveBeenCalledWith('/api/scenario-batches/42/export', 'scenario-batch-42.xlsx');
    expect(api).not.toHaveBeenCalledWith('/api/scenario-batches/42');
  });

  describe.each(['history', 'batch'] as const)('%s run output', (page) => {
    it('shows each output in a separate full-width row and can hide it', async () => {
      const runs = [
        { Id: 91, ScenariosId: 1, Status: 'Complete', StartTime: null, EndTime: null, Outputpreview: 'First line\nSecond line' },
        { Id: 92, ScenariosId: 2, Status: 'Failed', StartTime: null, EndTime: null, Outputpreview: 'Other output' },
        { Id: 93, ScenariosId: 3, Status: 'Pending', StartTime: null, EndTime: null, Outputpreview: null },
      ];
      vi.mocked(api).mockImplementation(async (path) => {
        if (path.startsWith('/api/scenario-batches/page?')) return { batches: [{ Id: 42, NumberTask: 3, Status: 'Complete', StratTime: null, EndTime: null }], total: 1 };
        if (path === '/api/scenario-batches/42') return { batch: { Id: 42, runs } };
        return { runs, total: runs.length };
      });
      const user = userEvent.setup();
      render(<MemoryRouter>{page === 'batch' ? <Batches /> : <HistoryPage />}</MemoryRouter>);
      if (page === 'batch') await user.click(await screen.findByText('Batch #42'));
      const toggle = await screen.findByRole('button', { name: 'Toggle output of run 91' });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('button', { name: 'Toggle output of run 93' })).not.toBeInTheDocument();
      await user.click(toggle);
      const output = screen.getByText('First line Second line');
      expect(output.tagName).toBe('PRE');
      expect(output.closest('td')).toHaveAttribute('colspan', '7');
      expect(output.closest('tr')?.previousElementSibling).toContainElement(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await user.click(screen.getByRole('button', { name: 'Toggle output of run 92' }));
      expect(screen.getByText('Other output')).toBeInTheDocument();
      await user.click(toggle);
      expect(screen.queryByText('First line Second line')).not.toBeInTheDocument();
      expect(screen.getByText('Other output')).toBeInTheDocument();
    });
  });

  it('shows download errors and allows retry', async () => {
    vi.mocked(api).mockResolvedValue({ batches: [], total: 0 });
    vi.mocked(downloadFile).mockReset().mockRejectedValueOnce(new Error('No batches found to export.')).mockResolvedValueOnce();
    const user = userEvent.setup();
    render(<MemoryRouter><Batches /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Export Excel' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No batches found to export.');
    await user.click(screen.getByRole('button', { name: 'Export Excel' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('still expands and collapses batch details', async () => {
    vi.mocked(api).mockImplementation(async (path) => path.startsWith('/api/scenario-batches/page?')
      ? { batches: [{ Id: 42, NumberTask: 1, Status: 'Complete', StratTime: null, EndTime: null }], total: 1 }
      : { batch: { Id: 42, runs: [] } });
    const user = userEvent.setup();
    render(<MemoryRouter><Batches /></MemoryRouter>);
    await user.click(await screen.findByText('Batch #42'));
    expect(await screen.findByText('No runs recorded')).toBeInTheDocument();
    await user.click(screen.getByText('Batch #42'));
    await waitFor(() => expect(screen.queryByText('No runs recorded')).not.toBeInTheDocument());
  });

  it.each(['batch', 'history'] as const)('requests the next %s page and applies sorting', async (pageType) => {
    vi.mocked(api).mockImplementation(async (path) => {
      const params = new URL(path, 'http://localhost').searchParams;
      const page = Number(params.get('page'));
      return pageType === 'batch'
        ? { batches: [{ Id: page, NumberTask: 1, Status: 'Complete', StratTime: null, EndTime: null }], total: 101 }
        : { runs: [{ Id: page, ScenariosId: 1, Status: 'Complete', StartTime: null, EndTime: null, Outputpreview: null }], total: 101 };
    });
    const user = userEvent.setup();
    render(<MemoryRouter>{pageType === 'batch' ? <Batches /> : <HistoryPage />}</MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Page 2 of 5 · 101 records');
    expect(screen.getByLabelText('Rows per page')).toHaveValue('25');
    await user.selectOptions(screen.getByLabelText('Rows per page'), '50');
    await waitFor(() => expect(vi.mocked(api).mock.calls.some(([path]) => path.includes('pageSize=50') && path.includes('page=1'))).toBe(true));
    await screen.findByText('Page 1 of 3 · 101 records');
    await user.selectOptions(screen.getByLabelText('Rows per page'), '100');
    await waitFor(() => expect(vi.mocked(api).mock.calls.some(([path]) => path.includes('pageSize=100'))).toBe(true));
    await user.click(await screen.findByRole('button', { name: 'Sort by Status' }));
    await waitFor(() => expect(vi.mocked(api).mock.calls.some(([path]) => path.includes('page=1') && path.includes('sort=status') && path.includes('direction=asc'))).toBe(true));
    await user.click(await screen.findByRole('button', { name: 'Sort by Status, ascending' }));
    await waitFor(() => expect(vi.mocked(api).mock.calls.some(([path]) => path.includes('sort=status') && path.includes('direction=desc'))).toBe(true));
    if (pageType === 'history') expect(screen.getByRole('columnheader', { name: /Status/ })).toHaveAttribute('aria-sort', 'descending');
    for (const [label, field] of [['Start time', 'start'], ['End time', 'end'], ['Elapsed', 'elapsed']]) {
      await user.click(await screen.findByRole('button', { name: `Sort by ${label}` }));
      await waitFor(() => expect(vi.mocked(api).mock.calls.some(([path]) => path.includes(`sort=${field}`) && path.includes('direction=asc'))).toBe(true));
    }
  });
});

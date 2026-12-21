import { describe, expect, it, vi } from 'vitest';
import { createApi } from './api';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('JWT runner API client', () => {
  it('sends the login JWT directly without any session-page requests', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(json({ rows: [] }))
      .mockResolvedValueOnce(json({ ok: true }));
    const api = createApi(fetcher, () => 'test-jwt');
    await api('/api/state');
    await api('/api/rows', { method: 'POST', body: { name: 'Test' } });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith('/api/rows', expect.objectContaining({
      method: 'POST',
      headers: { Authorization: 'Bearer test-jwt', 'Content-Type': 'application/json' },
      body: '{"name":"Test"}',
    }));
  });

  it('rejects signed-out requests without contacting the backend', async () => {
    const fetcher = vi.fn<typeof fetch>();
    const api = createApi(fetcher, () => null);
    await expect(api('/api/state')).rejects.toThrow('Sign in');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('expires the current JWT session on 401 without replaying the request', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(json({ detail: 'Invalid or expired token' }, 401));
    const expire = vi.fn();
    const api = createApi(fetcher, () => 'expired-jwt', expire);
    await expect(api('/api/run', { method: 'POST' })).rejects.toThrow('Invalid or expired token');
    expect(expire).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('does not expire a new login when an older request returns 401', async () => {
    let token = 'old-jwt';
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
      token = 'new-jwt';
      return json({ detail: 'Expired' }, 401);
    });
    const expire = vi.fn();
    const api = createApi(fetcher, () => token, expire);
    await expect(api('/api/state')).rejects.toThrow('Expired');
    expect(expire).not.toHaveBeenCalled();
  });

  it('preserves multipart uploads and backend validation errors', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(json({ error: 'Missing required workbook headers.' }, 400));
    const api = createApi(fetcher, () => 'test-jwt');
    const body = new FormData();
    body.append('file', new File(['invalid'], 'commands.xlsx'));
    await expect(api('/api/upload', { method: 'POST', body })).rejects.toThrow('Missing required workbook headers.');
    expect(fetcher).toHaveBeenLastCalledWith('/api/upload', expect.objectContaining({
      body, headers: { Authorization: 'Bearer test-jwt' },
    }));
  });

  it('downloads workbook responses with bearer authentication', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('workbook'));
    const api = createApi(fetcher, () => 'test-jwt');
    const blob = await api('/api/scenario-batches/42/export', { blob: true });
    expect(await blob.text()).toBe('workbook');
    expect(fetcher).toHaveBeenCalledWith('/api/scenario-batches/42/export', expect.objectContaining({
      headers: { Authorization: 'Bearer test-jwt' },
    }));
  });
});

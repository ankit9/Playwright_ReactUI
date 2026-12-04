import { describe, expect, it, vi } from 'vitest';
import { createApi } from './api';

const session = (token: string) => new Response(`<meta name="runner-token" content="${token}">`);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('runner API authentication', () => {
  it('shares the token bootstrap and sends JSON requests with the runner token', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(session('test-token'))
      .mockResolvedValueOnce(json({ rows: [] }))
      .mockResolvedValueOnce(json({ ok: true }));
    const api = createApi(fetcher);
    await api('/api/state');
    await api('/api/rows', { method: 'POST', body: { name: 'Test' } });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher).toHaveBeenLastCalledWith('/api/rows', expect.objectContaining({
      method: 'POST',
      headers: { 'X-Runner-Token': 'test-token', 'Content-Type': 'application/json' },
      body: '{"name":"Test"}',
    }));
  });

  it('refreshes a rejected process token only once and surfaces a second rejection', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(session('old'))
      .mockResolvedValueOnce(json({ error: 'Invalid browser token.' }, 403))
      .mockResolvedValueOnce(session('new'))
      .mockResolvedValueOnce(json({ error: 'Still rejected.' }, 403));
    const api = createApi(fetcher);
    await expect(api('/api/state')).rejects.toThrow('Still rejected.');
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(fetcher).toHaveBeenLastCalledWith('/api/state', expect.objectContaining({
      headers: { 'X-Runner-Token': 'new' },
    }));
  });

  it('does not set a multipart Content-Type and preserves backend validation errors', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(session('token'))
      .mockResolvedValueOnce(json({ error: 'Missing required workbook headers.' }, 400));
    const api = createApi(fetcher);
    const body = new FormData();
    body.append('file', new File(['invalid'], 'commands.xlsx'));
    await expect(api('/api/upload', { method: 'POST', body })).rejects.toThrow('Missing required workbook headers.');
    expect(fetcher).toHaveBeenLastCalledWith('/api/upload', expect.objectContaining({
      body, headers: { 'X-Runner-Token': 'token' },
    }));
  });

  it('retries bootstrap after a missing token instead of caching a failed session', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('<html>Wrong server</html>'))
      .mockResolvedValueOnce(session('recovered'))
      .mockResolvedValueOnce(json({ ok: true }));
    const api = createApi(fetcher);
    await expect(api('/api/state')).rejects.toThrow('Runner session token is missing');
    await expect(api('/api/state')).resolves.toEqual({ ok: true });
  });

  it('identifies a missing session page and allows recovery after fixing the proxy', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(json({ detail: 'Not Found' }, 404))
      .mockResolvedValueOnce(session('recovered'))
      .mockResolvedValueOnce(json({ rows: [] }));
    const api = createApi(fetcher);
    await expect(api('/api/state')).rejects.toThrow('Set RUNNER_SESSION_URL to the Flask runner URL');
    await expect(api('/api/state')).resolves.toEqual({ rows: [] });
  });
});

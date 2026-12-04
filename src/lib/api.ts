interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  blob?: boolean;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createApi(fetcher: typeof fetch = (...args) => fetch(...args)) {
  let tokenPromise: Promise<string> | undefined;

  function getToken() {
    if (!tokenPromise) {
      tokenPromise = (async () => {
        const response = await fetcher('/runner-session', { cache: 'no-store' });
        if (!response.ok) {
          throw new Error(response.status === 404
            ? 'Runner session page not found. Set RUNNER_SESSION_URL to the Flask runner URL, not the FastAPI URL, and restart Vite.'
            : `Cannot load the runner session (HTTP ${response.status}). Start the Flask runner at RUNNER_SESSION_URL (default http://127.0.0.1:8765) and retry.`);
        }
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const token = html.querySelector<HTMLMetaElement>('meta[name="runner-token"]')?.content;
        if (!token) throw new Error('Runner session token is missing. Check the backend URL.');
        return token;
      })().catch((error) => {
        tokenPromise = undefined;
        throw error;
      });
    }
    return tokenPromise;
  }

  function request(path: string, options: RequestOptions & { blob: true }, retry?: boolean): Promise<Blob>;
  function request<T = unknown>(path: string, options?: RequestOptions & { blob?: false }, retry?: boolean): Promise<T>;
  async function request(path: string, { method = 'GET', body, signal, blob = false }: RequestOptions = {}, retry = true): Promise<unknown> {
    const token = await getToken();
    const isForm = body instanceof FormData;
    const response = await fetcher(path, {
      method,
      signal,
      cache: 'no-store',
      headers: {
        'X-Runner-Token': token,
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
    });
    // A backend restart invalidates its per-process token before any API handler runs.
    if (response.status === 403 && retry) {
      tokenPromise = undefined;
      return blob
        ? request(path, { method, body, signal, blob: true }, false)
        : request(path, { method, body, signal }, false);
    }
    if (!response.ok) {
      const text = await response.text();
      let message = `Request failed (${response.status}).`;
      if (response.headers.get('content-type')?.includes('application/json')) {
        const data: unknown = JSON.parse(text);
        if (typeof data === 'object' && data !== null) {
          if ('error' in data && typeof data.error === 'string' && data.error) message = data.error;
          else if ('detail' in data && typeof data.detail === 'string' && data.detail) message = data.detail;
        }
      }
      if (response.status === 502 || response.status === 500 && !text) {
        message += ' Check that the local Flask backend is running.';
      }
      throw new Error(message);
    }
    return blob ? response.blob() : response.json();
  }
  return request;
}

export const api = createApi();

export async function exportCommands() {
  const blob = await api('/api/export', { blob: true });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'commands.xlsx';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

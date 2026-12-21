interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  blob?: boolean;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

let accessToken: string | null = null;
let expireSession: (() => void) | undefined;

export function configureApiAuth(token: string | null, onExpired?: () => void) {
  accessToken = token;
  expireSession = onExpired;
}

export function createApi(
  fetcher: typeof fetch = (...args) => fetch(...args),
  getAccessToken: () => string | null = () => accessToken,
  onUnauthorized: () => void = () => expireSession?.(),
) {

  function request(path: string, options: RequestOptions & { blob: true }): Promise<Blob>;
  function request<T = unknown>(path: string, options?: RequestOptions & { blob?: false }): Promise<T>;
  async function request(path: string, { method = 'GET', body, signal, blob = false }: RequestOptions = {}): Promise<unknown> {
    const token = getAccessToken();
    if (!token) throw new Error('Sign in before accessing the workspace.');
    const isForm = body instanceof FormData;
    const response = await fetcher(path, {
      method,
      signal,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      if (response.status === 401 && getAccessToken() === token) onUnauthorized();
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
        message += ' Check FastAPI and its private command runner.';
      }
      throw new Error(message);
    }
    return blob ? response.blob() : response.json();
  }
  return request;
}

export const api = createApi();

export async function downloadFile(path: string, filename: string) {
  const blob = await api(path, { blob: true });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportCommands() {
  await downloadFile('/api/export', 'commands.xlsx');
}

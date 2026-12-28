/** The API sits next to the app, also when both live in a folder such as /abas. */
export const API = `${import.meta.env.BASE_URL}api/v1`;

export class ApiFailure extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
async function send<T>(method: string, path: string, body?: unknown, file?: File): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method, headers: { 'x-mindset-client': 'web', ...(file ? { 'content-type': 'application/octet-stream' } : body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: file ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch {
    throw new ApiFailure(0, 'offline', 'اتصال برقرار نشد. اینترنت خود را بررسی کنید و دوباره امتحان کنید.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const failure = new ApiFailure(res.status, data?.error?.code ?? 'server', data?.error?.message ?? 'مشکلی پیش آمد. لطفاً دوباره امتحان کنید.');
    if (failure.code === 'unauthenticated' && path !== '/auth/me') window.dispatchEvent(new Event('mindset:signed-out'));
    throw failure;
  }
  return data as T;
}
export const api = {
  get: <T>(path: string) => send<T>('GET', path),
  post: <T = unknown>(path: string, body?: unknown) => send<T>('POST', path, body),
  put: <T = unknown>(path: string, body?: unknown) => send<T>('PUT', path, body),
  patch: <T = unknown>(path: string, body?: unknown) => send<T>('PATCH', path, body),
  upload: <T = unknown>(path: string, file: File) => send<T>('PUT', path, undefined, file),
  del: <T = unknown>(path: string) => send<T>('DELETE', path),
};

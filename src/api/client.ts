import { APIURLS } from '../constants/apiUrls';

export class ApiError extends Error {
  constructor(public readonly status: number) {
    super('Dog API returned HTTP ' + status);
  }
}

const transient = new Set([408, 429, 500, 502, 503, 504]);
interface Options { retries?: number; timeoutMs?: number; baseDelayMs?: number }

export async function fetchJsonWithRetry(path: string, options: Options = {}): Promise<unknown> {
  const { retries = 3, timeoutMs = 12000, baseDelayMs = 500 } = options;
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(APIURLS.baseUrl + path, {
        signal: controller.signal, headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new ApiError(response.status);
      return await response.json();
    } catch (error) {
      const retryable = error instanceof ApiError ? transient.has(error.status)
        : error instanceof TypeError || controller.signal.aborted;
      if (attempt >= retries || !retryable) throw error;
    } finally {
      clearTimeout(timer);
    }
    const delay = Math.min(8000, baseDelayMs * 2 ** attempt) * (1 + Math.random() / 4);
    await new Promise<void>(resolve => setTimeout(resolve, delay));
  }
}

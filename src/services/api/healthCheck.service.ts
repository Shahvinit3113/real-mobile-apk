import { ENV } from '../../config';

const HEALTH_ENDPOINT = `${ENV.API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/health`;

/**
 * Probes the backend `/health` endpoint with a bounded timeout.
 * Returns `true` when the service responds with a 2xx status, `false` otherwise.
 */
export async function checkServiceHealth(timeoutMs = 5000): Promise<boolean> {
  if (typeof fetch !== 'function') {
    return false;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(HEALTH_ENDPOINT, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

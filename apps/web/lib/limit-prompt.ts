// Client helpers for the free-plan limit prompt. The server returns
// { error: { code: 'LIMIT_REACHED', message, details } } with status 402.

export const LIMIT_EVENT = 'govirall:limit';

export type LimitError = {
  code: 'LIMIT_REACHED';
  message: string;
  details?: { resource?: string; limit?: number; used?: number; resetsAt?: string; tier?: string };
};

export function isLimitError(err: unknown): err is LimitError {
  return !!err && typeof err === 'object' && (err as { code?: string }).code === 'LIMIT_REACHED';
}

/** Opens the upgrade prompt if this API error is a limit. Returns true when it did. */
export function notifyLimit(err: unknown): boolean {
  if (typeof window === 'undefined' || !isLimitError(err)) return false;
  window.dispatchEvent(new CustomEvent(LIMIT_EVENT, { detail: err }));
  return true;
}

/** Sends a client-side funnel event. Best effort; never throws. */
export function trackClient(event: 'paywall_viewed' | 'upgrade_clicked', properties: Record<string, unknown> = {}) {
  try {
    void fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, properties }),
      keepalive: true,
    });
  } catch {
    // ignore
  }
}

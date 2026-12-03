import { ApiError, ApiErrorKind } from '../api/api.errors';

/** What to say for each kind of failure in one context; `fallback` covers the rest. */
export interface ErrorMessages extends Partial<Record<ApiErrorKind, string>> {
  fallback: string;
}

const OFFLINE = 'Cannot reach the server. Is it running?';

/**
 * Turns a domain error into something worth showing a person. Each store says
 * what a failure means in its own context — "unauthorized" is a wrong password
 * at sign-in but an expired session when saving. The server's own explanation
 * of an invalid request wins when it gave one.
 */
export function messageFor(error: unknown, messages: ErrorMessages): string {
  const apiError = error as ApiError | null;
  const kind = apiError?.kind;

  if (kind === 'invalid' && apiError?.detail) return apiError.detail;
  if (kind === 'offline') return messages.offline ?? OFFLINE;

  return (kind && messages[kind]) ?? messages.fallback;
}

import { HttpErrorResponse } from '@angular/common/http';

export const GENERIC_ERROR = 'The request failed. Try again.';

/** The reason an API call failed, in the words the API gave (its `detail`, which can be text, `{message}` or a list of field problems). */
export function describe(error: unknown, fallback = GENERIC_ERROR): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0) {
    return 'The server could not be reached.';
  }
  const detail: unknown = error.error?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = (detail as unknown[]).map((item) =>
      typeof item === 'object' && item !== null ? (item as { msg?: unknown }).msg : undefined,
    );
    const text = messages
      .filter((message): message is string => typeof message === 'string')
      .join(' ');
    return text || fallback;
  }
  if (typeof detail === 'object' && detail !== null) {
    const { message, reason } = detail as { message?: unknown; reason?: unknown };
    return typeof message === 'string' ? message : typeof reason === 'string' ? reason : fallback;
  }
  return fallback;
}

/** The `code` the API put in a 409 or 403 `detail`, when there is one. */
export function codeOf(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }
  const code: unknown = (error.error?.detail as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : null;
}

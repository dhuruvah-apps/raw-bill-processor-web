import { HttpErrorResponse } from '@angular/common/http';

export const GENERIC_ERROR = 'The request failed. Try again.';

/** The `detail` of an error body from the API, whatever shape it has. */
function detailOf(error: HttpErrorResponse): unknown {
  const body: unknown = error.error;
  return typeof body === 'object' && body !== null && 'detail' in body ? body.detail : undefined;
}

/** The reason an API call failed, in the words the API gave (its `detail`, which can be text, `{message}` or a list of field problems). */
export function describe(error: unknown, fallback = GENERIC_ERROR): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (error.status === 0) {
    return 'The server could not be reached.';
  }
  const detail = detailOf(error);
  if (typeof detail === 'string') {
    return detail;
  }
  if (Array.isArray(detail)) {
    const messages = (detail as unknown[]).map((item) => (typeof item === 'object' && item !== null ? (item as { msg?: unknown }).msg : undefined));
    const text = messages.filter((message): message is string => typeof message === 'string').join(' ');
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
  return textFieldOf(error, 'code');
}

/** The `job_id` the API put in the 409 for a job of that kind that is already waiting or running. */
export function jobIdOf(error: unknown): string | null {
  return textFieldOf(error, 'job_id');
}

/** The list of what is still wrong that the API puts in the 422 for a bill that cannot be released yet. */
export function reasonsOf(error: unknown): string[] {
  if (!(error instanceof HttpErrorResponse)) {
    return [];
  }
  const detail = detailOf(error);
  const reasons: unknown = typeof detail === 'object' && detail !== null ? Reflect.get(detail, 'reasons') : undefined;
  return Array.isArray(reasons) ? reasons.filter((reason): reason is string => typeof reason === 'string') : [];
}

function textFieldOf(error: unknown, field: string): string | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }
  const detail = detailOf(error);
  if (typeof detail !== 'object' || detail === null) {
    return null;
  }
  const value: unknown = Reflect.get(detail, field);
  return typeof value === 'string' ? value : null;
}

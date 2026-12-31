import type { JobOut } from '../api/types';

const STATUSES: readonly string[] = ['queued', 'running', 'succeeded', 'failed'];

export function isFinished(job: JobOut): boolean {
  return job.status === 'succeeded' || job.status === 'failed';
}

/** The result of a finished job is free-form JSON; a count in it is read only when it is a number. */
export function countIn(result: JobOut['result'], name: string): number | null {
  const value = result[name];
  return typeof value === 'number' ? value : null;
}

/** Whether an event body looks like a job: the API sends the same JSON as `GET /jobs/{id}`. */
function isJob(value: unknown): value is JobOut {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const status: unknown = Reflect.get(value, 'status');
  return typeof Reflect.get(value, 'id') === 'string' && typeof status === 'string' && STATUSES.includes(status) && Array.isArray(Reflect.get(value, 'messages'));
}

/** The job in one server-sent event (the lines up to a blank line), or `null` for a comment such as the keep-alive. */
export function jobIn(block: string): JobOut | null {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith(':')) {
      continue;
    }
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') {
      event = value;
    } else if (field === 'data') {
      data.push(value);
    }
  }
  if (event !== 'job' || data.length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(data.join('\n'));
    return isJob(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

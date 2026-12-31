import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable, exhaustMap, retry, takeWhile, timer } from 'rxjs';

import { API, type JobOut } from '../api/types';

const POLL_MS = 1500;
const RETRIES = 3;

export function isFinished(job: JobOut): boolean {
  return job.status === 'succeeded' || job.status === 'failed';
}

/**
 * A job as it changes, until it has finished. This is the one place that decides how the updates arrive: for now by asking
 * `GET /jobs/{id}` every moment, and a stream (server-sent events) once the API has one.
 */
@Injectable({ providedIn: 'root' })
export class JobFeed {
  private readonly http = inject(HttpClient);

  watch(id: string): Observable<JobOut> {
    return timer(0, POLL_MS).pipe(
      exhaustMap(() => this.http.get<JobOut>(`${API}/jobs/${encodeURIComponent(id)}`).pipe(retry({ count: RETRIES, delay: POLL_MS }))),
      takeWhile((job) => !isFinished(job), true),
    );
  }
}

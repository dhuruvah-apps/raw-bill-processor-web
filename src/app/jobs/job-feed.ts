import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, type Subscription, exhaustMap, retry, takeWhile, timer } from 'rxjs';

import { API, type JobOut } from '../api/types';
import { SessionStore } from '../core/session-store';
import { isFinished, jobIn } from './job-helpers';

const POLL_MS = 1500;
const RETRIES = 3;

/**
 * A job as it changes, until it has finished. This is the one place that decides how the updates arrive: from the API's
 * stream of server-sent events (`GET /jobs/{id}/events`), and by asking `GET /jobs/{id}` every moment when there is no stream
 * (an older API) or it breaks off before the job has finished.
 */
@Injectable({ providedIn: 'root' })
export class JobFeed {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionStore);

  watch(id: string): Observable<JobOut> {
    return new Observable<JobOut>((subscriber) => {
      const abort = new AbortController();
      let polling: Subscription | undefined;
      const poll = (): void => {
        if (!subscriber.closed) {
          polling = this.poll(id).subscribe(subscriber);
        }
      };
      this.stream(id, abort.signal, (job) => {
        subscriber.next(job);
      })
        .then((finished) => {
          if (finished) {
            subscriber.complete();
          } else {
            poll();
          }
        })
        .catch(poll);
      return () => {
        abort.abort();
        polling?.unsubscribe();
      };
    });
  }

  /** Read the stream. `true` when it ended with the job finished; `false` when there was no stream or it broke off. */
  private async stream(id: string, signal: AbortSignal, emit: (job: JobOut) => void): Promise<boolean> {
    const response = await this.open(id, signal);
    if (!response.ok || response.body === null) {
      return false;
    }
    return this.pump(response.body.pipeThrough(new TextDecoderStream()).getReader(), '', emit);
  }

  /** Take the next piece of the stream, pass on the jobs in it, and go on until the job has finished or the stream ends. */
  private async pump(reader: ReadableStreamDefaultReader<string>, buffer: string, emit: (job: JobOut) => void): Promise<boolean> {
    const { done, value } = await reader.read();
    if (done) {
      return false;
    }
    const blocks = (buffer + value).replaceAll('\r\n', '\n').split('\n\n');
    const rest = blocks.pop() ?? ''; // an event that is not complete yet
    let finished = false;
    for (const job of blocks.map(jobIn)) {
      if (job !== null) {
        emit(job);
        finished = isFinished(job);
        if (finished) {
          break;
        }
      }
    }
    if (finished) {
      await reader.cancel();
      return true;
    }
    return this.pump(reader, rest, emit);
  }

  /** The bearer token goes in a header, which `EventSource` cannot send, so this is a plain `fetch`. An expired token is renewed once. */
  private async open(id: string, signal: AbortSignal): Promise<Response> {
    const connect = async (): Promise<Response> => {
      const headers = new Headers({ Accept: 'text/event-stream' });
      const token = this.session.token();
      if (token !== null) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(`${API}/jobs/${encodeURIComponent(id)}/events`, { headers, signal });
    };
    const response = await connect();
    return response.status === 401 && (await this.session.refresh()) ? connect() : response;
  }

  private poll(id: string): Observable<JobOut> {
    return timer(0, POLL_MS).pipe(
      exhaustMap(() => this.http.get<JobOut>(`${API}/jobs/${encodeURIComponent(id)}`).pipe(retry({ count: RETRIES, delay: POLL_MS }))),
      takeWhile((job) => !isFinished(job), true),
    );
  }
}

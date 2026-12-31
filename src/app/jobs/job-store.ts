import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, firstValueFrom, pipe, switchMap, tap } from 'rxjs';

import { API, type JobOut } from '../api/types';
import { describe, jobIdOf } from '../core/errors';
import { SessionStore } from '../core/session-store';
import { JobFeed, isFinished } from './job-feed';

/** The jobs of the bills page: reading the uploaded files, and reading the ones that failed once more. */
export const BILL_JOBS: readonly string[] = ['process-bills', 'retry-bills'];
export type BillJob = 'process' | 'retry';

interface JobState {
  job: JobOut | null;
  /** The request that starts a job is on its way. */
  starting: boolean;
  error: string | null;
  /** How many jobs have finished since the page opened: a page that shows their effect reloads when it changes. */
  completions: number;
}

/** The result of a finished job is free-form JSON; a count in it is read only when it is a number. */
export function countIn(result: JobOut['result'], name: string): number | null {
  const value = result[name];
  return typeof value === 'number' ? value : null;
}

/**
 * The job that is reading bills: started here, or found already running (started by someone else, or before a reload).
 * Reading takes minutes, and while it runs the API refuses other changes with 409, so the pages that change things ask `running`.
 */
export const JobStore = signalStore(
  { providedIn: 'root' },
  withState<JobState>({ job: null, starting: false, error: null, completions: 0 }),
  withComputed(({ job, starting }) => ({
    running: computed(() => {
      const current = job();
      return starting() || (current !== null && !isFinished(current));
    }),
  })),
  withMethods((store, http = inject(HttpClient), feed = inject(JobFeed), session = inject(SessionStore)) => {
    const follow = rxMethod<string>(
      pipe(
        switchMap((id) =>
          feed.watch(id).pipe(
            tap((job) => {
              patchState(store, { job });
              if (isFinished(job)) {
                patchState(store, { completions: store.completions() + 1 });
              }
            }),
            catchError((error: unknown) => {
              patchState(store, { job: null, error: describe(error) });
              return EMPTY;
            }),
          ),
        ),
      ),
    );

    return {
      /** Start reading the files waiting in the upload folders (`process`) or the ones that failed before (`retry`). */
      async start(kind: BillJob, period: string | null): Promise<void> {
        patchState(store, { starting: true, error: null, job: null });
        try {
          const job = await firstValueFrom(http.post<JobOut>(`${API}/bills/${kind}`, null, { params: period === null ? {} : { period } }));
          patchState(store, { job, starting: false });
          follow(job.id);
        } catch (error) {
          const running = jobIdOf(error);
          patchState(store, { starting: false });
          if (running === null) {
            patchState(store, { error: describe(error) });
          } else {
            follow(running); // the same job is already running: show its progress
          }
        }
      },

      /** Look for a job that is already running, as after a reload. Viewers cannot see jobs, so they are not asked. */
      async resume(): Promise<void> {
        if (!session.canOperate()) {
          return;
        }
        try {
          const jobs = await firstValueFrom(http.get<JobOut[]>(`${API}/jobs`));
          const active = jobs.find((job) => BILL_JOBS.includes(job.kind) && !isFinished(job));
          if (active !== undefined) {
            patchState(store, { job: active });
            follow(active.id);
          }
        } catch {
          // Nothing to show: the buttons still work, and a refused request says why.
        }
      },

      /** Clear the finished job (and its message) from the page. */
      dismiss(): void {
        patchState(store, { job: null, error: null });
      },
    };
  }),
  withHooks({
    onInit(store) {
      void store.resume();
    },
  }),
);

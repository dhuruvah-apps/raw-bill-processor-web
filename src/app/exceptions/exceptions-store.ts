import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, firstValueFrom, forkJoin, pipe, switchMap, tap } from 'rxjs';

import { API, type FailedFileOut, type HeldBillOut, type MoveOut, type MoveTarget, type ReleaseIn, type ReleaseOut } from '../api/types';
import { describe, reasonsOf } from '../core/errors';
import { queryParams } from '../shared/http-helpers';
import { ExceptionCountsStore } from './exception-counts-store';

interface ExceptionsState {
  /** MM-YYYY, or `null` for the starting period in Settings. */
  period: string | null;
  held: HeldBillOut[];
  files: FailedFileOut[];
  targets: MoveTarget[];
  loading: boolean;
  /** A move, a release or a discard is being sent. */
  busy: boolean;
  error: string | null;
  /** What is still wrong with a bill the API would not release, one reason to a line. */
  reasons: string[];
  /** Raised to load the lists again after a change. */
  refreshes: number;
}

interface ExceptionsQuery {
  period: string | null;
  refreshes: number;
}

/** The bills held back at intake and the files that could not be read, for a period, and what is done about them. */
export const ExceptionsStore = signalStore(
  withState<ExceptionsState>({
    period: null,
    held: [],
    files: [],
    targets: [],
    loading: false,
    busy: false,
    error: null,
    reasons: [],
    refreshes: 0,
  }),
  withComputed((store) => ({
    query: computed<ExceptionsQuery>(() => ({ period: store.period(), refreshes: store.refreshes() })),
  })),
  withMethods((store, http = inject(HttpClient), counts = inject(ExceptionCountsStore)) => {
    const periodParams = (): { params: Record<string, string | number> } => ({ params: queryParams({ period: store.period() }) });

    /** Send a change. On success the lists and the menu counts load again. `undefined` when it was refused (the reason is in `error`). */
    const act = async <T>(request: () => Promise<T>): Promise<T | undefined> => {
      patchState(store, { busy: true, error: null, reasons: [] });
      try {
        const result = await request();
        patchState(store, { busy: false, refreshes: store.refreshes() + 1 });
        void counts.refresh();
        return result;
      } catch (error) {
        patchState(store, { busy: false, error: describe(error), reasons: reasonsOf(error) });
        return undefined;
      }
    };

    const billUrl = (held: HeldBillOut, action: string): string =>
      `${API}/exceptions/bills/${encodeURIComponent(held.client_code)}/${encodeURIComponent(held.record_hash)}/${action}`;

    return {
      load: rxMethod<ExceptionsQuery>(
        pipe(
          tap(() => {
            patchState(store, { loading: true, error: null });
          }),
          switchMap(({ period }) =>
            forkJoin({
              held: http.get<HeldBillOut[]>(`${API}/exceptions/bills`, { params: queryParams({ period }) }),
              files: http.get<FailedFileOut[]>(`${API}/exceptions/files`, { params: queryParams({ period }) }),
            }).pipe(
              tap(({ held, files }) => {
                patchState(store, { held, files, loading: false });
              }),
              catchError((error: unknown) => {
                patchState(store, { loading: false, error: describe(error) });
                return EMPTY;
              }),
            ),
          ),
        ),
      ),

      setPeriod: (period: string | null): void => {
        patchState(store, { period });
      },

      /** The clients a held bill can be moved to. */
      async loadTargets(): Promise<void> {
        try {
          patchState(store, { targets: await firstValueFrom(http.get<MoveTarget[]>(`${API}/exceptions/targets`, periodParams())) });
        } catch (error) {
          patchState(store, { error: describe(error) });
        }
      },

      /**
       * Correct a held bill and release it to review. The API checks it as it would a fresh bill: when it still fails, nothing
       * changes, `error` says so and `reasons` lists what is still wrong. The result has the released bill's new hash.
       */
      async release(held: HeldBillOut, edit: ReleaseIn): Promise<ReleaseOut | undefined> {
        return act(async () => firstValueFrom(http.post<ReleaseOut>(billUrl(held, 'release'), edit, periodParams())));
      },

      /** Move a bill dropped into the wrong client's folder. The result says whether it now waits for review or is held there too. */
      async move(held: HeldBillOut, targetCode: string): Promise<MoveOut | undefined> {
        return act(async () => firstValueFrom(http.post<MoveOut>(billUrl(held, 'move'), { target_code: targetCode }, periodParams())));
      },

      /** Throw away a held bill that is not a real invoice. The reason is logged and the original stays in the archive. */
      async discard(held: HeldBillOut, reason: string): Promise<boolean> {
        const done = await act(async () => {
          await firstValueFrom(http.post(billUrl(held, 'discard'), { reason }, periodParams()));
          return true;
        });
        return done === true;
      },

      /** Set aside a file that could not be read. It is moved to a `discarded` folder, not deleted. */
      async discardFile(file: FailedFileOut, reason: string): Promise<boolean> {
        const done = await act(async () => {
          await firstValueFrom(
            http.post(`${API}/exceptions/files/${encodeURIComponent(file.client_code)}/discard`, { source_file: file.source_file, reason }, periodParams()),
          );
          return true;
        });
        return done === true;
      },
    };
  }),
  withHooks({
    onInit(store) {
      store.load(store.query);
    },
  }),
);

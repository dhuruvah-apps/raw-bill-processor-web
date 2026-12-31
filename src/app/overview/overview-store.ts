import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, pipe, switchMap, tap } from 'rxjs';

import { API, type PracticeOverviewOut } from '../api/types';
import { describe } from '../core/errors';
import { queryParams } from '../shared/http-helpers';

interface OverviewState {
  data: PracticeOverviewOut | null;
  loading: boolean;
  error: string | null;
}

/** Where every client stands for a period. Provided by the page, so it starts fresh each time the page opens. */
export const OverviewStore = signalStore(
  withState<OverviewState>({ data: null, loading: false, error: null }),
  withMethods((store, http = inject(HttpClient)) => ({
    /** Load the overview of a period (MM-YYYY), or of the starting period in Settings when `null`. A newer request cancels an older one. */
    load: rxMethod<string | null>(
      pipe(
        tap(() => {
          patchState(store, { loading: true, error: null });
        }),
        switchMap((period) =>
          http.get<PracticeOverviewOut>(`${API}/compliance/overview`, { params: queryParams({ period }) }).pipe(
            tap((data) => {
              patchState(store, { data, loading: false });
            }),
            catchError((error: unknown) => {
              patchState(store, { loading: false, error: describe(error) });
              return EMPTY;
            }),
          ),
        ),
      ),
    ),
  })),
);

import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';

import { API, type ExceptionCounts } from '../api/types';

/** How many held bills and failed files wait for attention (the starting period), for the badge in the menu. */
export const ExceptionCountsStore = signalStore(
  { providedIn: 'root' },
  withState<{ counts: ExceptionCounts | null }>({ counts: null }),
  withMethods((store, http = inject(HttpClient)) => ({
    async refresh(): Promise<void> {
      try {
        patchState(store, { counts: await firstValueFrom(http.get<ExceptionCounts>(`${API}/exceptions/summary`)) });
      } catch {
        // The badge is a convenience: the pages show the real lists, and a failure there says why.
      }
    },
  })),
  withHooks({
    onInit(store) {
      void store.refresh();
    },
  }),
);

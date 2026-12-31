import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, pipe, switchMap, tap } from 'rxjs';

import { API, type ApprovalStatus, type BillPage, type ClientBillCounts } from '../api/types';
import { describe } from '../core/errors';

export type StatusFilter = ApprovalStatus | 'ALL';
export const PAGE_SIZE = 50;

interface BillsState {
  /** MM-YYYY, or `null` for the starting period in Settings. */
  period: string | null;
  status: StatusFilter;
  clientCode: string | null;
  offset: number;
  /** Raised to load the list and the counts again, as when bills have just been read. */
  refreshes: number;
  page: BillPage | null;
  summary: ClientBillCounts[];
  loading: boolean;
  error: string | null;
}

interface ListQuery {
  period: string | null;
  status: StatusFilter;
  clientCode: string | null;
  offset: number;
  refreshes: number;
}

interface SummaryQuery {
  period: string | null;
  refreshes: number;
}

/** Only the values that are set: the API takes a missing parameter as "use the default". */
function params(values: Record<string, string | number | null>): Record<string, string | number> {
  const set: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(values)) {
    if (value !== null) {
      set[name] = value;
    }
  }
  return set;
}

/** The bills of a period, filtered and paged, and how many each client has waiting, approved and rejected. */
export const BillsStore = signalStore(
  withState<BillsState>({
    period: null,
    status: 'PENDING',
    clientCode: null,
    offset: 0,
    refreshes: 0,
    page: null,
    summary: [],
    loading: false,
    error: null,
  }),
  withComputed((store) => ({
    query: computed<ListQuery>(() => ({
      period: store.period(),
      status: store.status(),
      clientCode: store.clientCode(),
      offset: store.offset(),
      refreshes: store.refreshes(),
    })),
    summaryQuery: computed<SummaryQuery>(() => ({ period: store.period(), refreshes: store.refreshes() })),
    total: computed(() => store.page()?.total ?? 0),
    from: computed(() => ((store.page()?.total ?? 0) === 0 ? 0 : store.offset() + 1)),
    to: computed(() => Math.min(store.offset() + PAGE_SIZE, store.page()?.total ?? 0)),
    hasPrevious: computed(() => store.offset() > 0),
    hasNext: computed(() => store.offset() + PAGE_SIZE < (store.page()?.total ?? 0)),
  })),
  withMethods((store, http = inject(HttpClient)) => ({
    /** Fetch the page for a query; a newer query cancels an older one still in flight. */
    loadList: rxMethod<ListQuery>(
      pipe(
        tap(() => {
          patchState(store, { loading: true, error: null });
        }),
        switchMap((query) =>
          http
            .get<BillPage>(`${API}/bills`, {
              params: params({
                period: query.period,
                approval_status: query.status,
                client_code: query.clientCode,
                limit: PAGE_SIZE,
                offset: query.offset,
              }),
            })
            .pipe(
              tap((page) => {
                patchState(store, { page, loading: false });
              }),
              catchError((error: unknown) => {
                patchState(store, { loading: false, error: describe(error) });
                return EMPTY;
              }),
            ),
        ),
      ),
    ),

    loadSummary: rxMethod<SummaryQuery>(
      pipe(
        switchMap(({ period }) =>
          http.get<ClientBillCounts[]>(`${API}/bills/summary`, { params: params({ period }) }).pipe(
            tap((summary) => {
              patchState(store, { summary });
            }),
            catchError(() => EMPTY), // the counts are a convenience: the list still works without them
          ),
        ),
      ),
    ),

    setPeriod: (period: string | null): void => {
      patchState(store, { period, offset: 0, clientCode: null });
    },
    setStatus: (status: StatusFilter): void => {
      patchState(store, { status, offset: 0 });
    },
    setClient: (clientCode: string | null): void => {
      patchState(store, { clientCode, offset: 0 });
    },
    nextPage: (): void => {
      patchState(store, { offset: store.offset() + PAGE_SIZE });
    },
    previousPage: (): void => {
      patchState(store, { offset: Math.max(0, store.offset() - PAGE_SIZE) });
    },
    /** Load the list and the counts again (new bills may have been read). */
    refresh: (): void => {
      patchState(store, { refreshes: store.refreshes() + 1 });
    },
  })),
  withHooks({
    onInit(store) {
      store.loadList(store.query);
      store.loadSummary(store.summaryQuery);
    },
  }),
);

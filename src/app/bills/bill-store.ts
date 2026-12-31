import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, firstValueFrom, pipe, switchMap, tap } from 'rxjs';

import { API, type BillEditIn, type BillOut, type BillPage } from '../api/types';
import { codeOf, describe } from '../core/errors';
import { queryParams } from '../shared/http-helpers';

/** Why a decision was refused in a way the person can fix (the API's 409 with a `code`). */
export interface Problem {
  code: string;
  message: string;
}

interface BillState {
  bill: BillOut | null;
  period: string | null;
  loading: boolean;
  /** A decision or a confirmation is being sent. */
  busy: boolean;
  error: string | null;
  problem: Problem | null;
}

/** One bill under review: its details, and the decisions made on it. */
export const BillStore = signalStore(
  withState<BillState>({ bill: null, period: null, loading: false, busy: false, error: null, problem: null }),
  withMethods((store, http = inject(HttpClient)) => {
    /** Send a change, keeping the page in step: the new bill, or why it was refused. Returns the bill when it worked. */
    const change = async (request: () => Promise<BillOut>): Promise<BillOut | null> => {
      patchState(store, { busy: true, error: null, problem: null });
      try {
        const bill = await request();
        patchState(store, { bill, busy: false });
        return bill;
      } catch (error) {
        const code = codeOf(error);
        patchState(store, code === null ? { busy: false, error: describe(error) } : { busy: false, problem: { code, message: describe(error) } });
        return null;
      }
    };

    const edit = async (body: BillEditIn): Promise<BillOut | null> => {
      const bill = store.bill();
      if (bill === null) {
        return null;
      }
      return change(async () =>
        firstValueFrom(http.patch<BillOut>(`${API}/bills/${encodeURIComponent(bill.record_hash)}`, body, { params: queryParams({ period: store.period() }) })),
      );
    };

    return {
      load: rxMethod<{ hash: string; period: string | null }>(
        pipe(
          tap(({ period }) => {
            patchState(store, { loading: true, error: null, problem: null, period, bill: null });
          }),
          switchMap(({ hash, period }) =>
            http.get<BillOut>(`${API}/bills/${encodeURIComponent(hash)}`, { params: queryParams({ period }) }).pipe(
              tap((bill) => {
                patchState(store, { bill, loading: false });
              }),
              catchError((error: unknown) => {
                patchState(store, { loading: false, error: describe(error) });
                return EMPTY;
              }),
            ),
          ),
        ),
      ),

      /** Approve or reject the bill. */
      async decide(status: 'APPROVED' | 'REJECTED', reason: string): Promise<BillOut | null> {
        const bill = store.bill();
        if (bill === null) {
          return null;
        }
        return change(async () =>
          firstValueFrom(
            http.post<BillOut>(`${API}/bills/${encodeURIComponent(bill.record_hash)}/decision`, { status, reason }, { params: queryParams({ period: store.period() }) }),
          ),
        );
      },

      /** Correct the bill. Changing the GSTIN or invoice number gives it a new hash, so the saved bill is returned. */
      edit,

      /** The operator checked the rates and codes the tool guessed. */
      async confirmRates(): Promise<BillOut | null> {
        return edit({ changes: {}, confirm_guess: true });
      },

      /** Say what kind of sale with no GST this is (nil-rated, exempt or non-GST), which approving it needs. */
      async setZeroTaxKind(kind: string): Promise<BillOut | null> {
        return edit({ changes: { zero_tax_kind: kind }, confirm_guess: false });
      },

      /** The hash of another bill still waiting for a decision (any client), or `null` when there is none. */
      async nextWaiting(): Promise<string | null> {
        const current = store.bill()?.record_hash;
        const page = await firstValueFrom(
          http.get<BillPage>(`${API}/bills`, { params: { ...queryParams({ period: store.period() }), approval_status: 'PENDING', limit: 2 } }),
        );
        return page.items.find((item) => item.record_hash !== current)?.record_hash ?? null;
      },
    };
  }),
);

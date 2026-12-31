import { HttpClient } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { firstValueFrom } from 'rxjs';

import { API, CLIENT_HEADER, type MfaRequiredOut, type TokenOut, type UserOut } from '../api/types';
import { atLeast } from '../shared/role-helpers';

/** What the first step of signing in led to: signed in, or the second step is needed. */
export type SignInResult = { kind: 'signed-in' } | { kind: 'second-factor'; mfaToken: string };

interface SessionState {
  user: UserOut | null;
  /** In memory only. The refresh token is an HttpOnly cookie the browser holds, so no script of this page can read it. */
  token: string | null;
}

/** Who is signed in. */
export const SessionStore = signalStore(
  { providedIn: 'root' },
  withState<SessionState>({ user: null, token: null }),
  withComputed(({ user }) => ({
    signedIn: computed(() => user() !== null),
    /** Operators and admins may change things; viewers only read. */
    canOperate: computed(() => atLeast(user()?.role, 'operator')),
  })),
  withMethods((store, http = inject(HttpClient)) => {
    let refreshing: Promise<boolean> | null = null;

    const adopt = (reply: TokenOut): void => {
      patchState(store, { user: reply.user, token: reply.access_token });
    };
    const clear = (): void => {
      patchState(store, { user: null, token: null });
    };

    const requestRefresh = async (): Promise<boolean> => {
      try {
        adopt(await firstValueFrom(http.post<TokenOut>(`${API}/auth/refresh`, {}, { headers: CLIENT_HEADER })));
        return true;
      } catch {
        clear();
        return false;
      }
    };

    return {
      clear,

      /** Swap the refresh cookie for a new access token. Calls made together share one request, because a refresh token works once. */
      async refresh(): Promise<boolean> {
        refreshing ??= requestRefresh().finally(() => {
          refreshing = null;
        });
        return refreshing;
      },

      /** At start: if the browser still has a refresh cookie, this is a signed-in session again. */
      async restore(): Promise<void> {
        await this.refresh();
      },

      async signIn(username: string, password: string): Promise<SignInResult> {
        const reply = await firstValueFrom(
          http.post<TokenOut | MfaRequiredOut>(`${API}/auth/login`, { username, password, use_cookie: true }),
        );
        if ('mfa_required' in reply) {
          return { kind: 'second-factor', mfaToken: reply.mfa_token };
        }
        adopt(reply);
        return { kind: 'signed-in' };
      },

      async completeSecondFactor(mfaToken: string, code: string): Promise<void> {
        adopt(await firstValueFrom(http.post<TokenOut>(`${API}/auth/login/totp`, { mfa_token: mfaToken, code, use_cookie: true })));
      },

      async reloadUser(): Promise<void> {
        if (store.token() === null) {
          return;
        }
        patchState(store, { user: await firstValueFrom(http.get<UserOut>(`${API}/auth/me`)) });
      },

      async signOut(): Promise<void> {
        try {
          await firstValueFrom(http.post(`${API}/auth/logout`, {}, { headers: CLIENT_HEADER }));
        } finally {
          clear();
        }
      },
    };
  }),
);

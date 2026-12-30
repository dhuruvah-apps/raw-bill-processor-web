import { HttpErrorResponse, type HttpInterceptorFn, type HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { API } from '../api/types';
import { SessionStore } from './session-store';

/** The calls that are made before there is a token, or that make one: they carry no bearer and are never retried. */
const OPEN = [
  `${API}/auth/login`,
  `${API}/auth/refresh`,
  `${API}/auth/logout`,
  `${API}/auth/oidc/status`,
];

function isOpen(url: string): boolean {
  return OPEN.some(
    (open) => url === open || url.startsWith(`${open}/`) || url.startsWith(`${open}?`),
  );
}

function needsTwoFactorSetup(error: HttpErrorResponse): boolean {
  const detail: unknown = error.error?.detail;
  return (
    error.status === 403 &&
    typeof detail === 'object' &&
    detail !== null &&
    (detail as { code?: unknown }).code === 'mfa_setup_required'
  );
}

/**
 * Puts the access token on calls to the API. A 401 means it has expired: the session is refreshed once (all calls that failed
 * together wait for the same refresh) and the call is repeated; if that fails too, the person is sent to sign in.
 * A 403 `mfa_setup_required` sends them to set up two-factor sign-in.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${API}/`) || isOpen(request.url)) {
    return next(request);
  }
  const session = inject(SessionStore);
  const router = inject(Router);
  const withToken = (original: HttpRequest<unknown>): HttpRequest<unknown> => {
    const token = session.token();
    return token === null
      ? original
      : original.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  };

  return next(withToken(request)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      if (needsTwoFactorSetup(error)) {
        void router.navigateByUrl('/mfa-setup');
        return throwError(() => error);
      }
      if (error.status !== 401) {
        return throwError(() => error);
      }
      return from(session.refresh()).pipe(
        switchMap((refreshed) => {
          if (!refreshed) {
            void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
            return throwError(() => error);
          }
          return next(withToken(request));
        }),
      );
    }),
  );
};

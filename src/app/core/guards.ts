import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import type { Role } from '../api/types';
import { SessionStore } from './session-store';

const ROLES: readonly Role[] = ['viewer', 'operator', 'admin'];

/** Only for signed-in people. Someone who has to set up two-factor sign-in is sent to do that first. */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const router = inject(Router);
  const user = session.user();
  if (user === null) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
  return user.mfa_setup_required ? router.createUrlTree(['/mfa-setup']) : true;
};

/** For the pages a signed-in person may still need before the rest (two-factor setup). */
export const signedInGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  return inject(SessionStore).signedIn()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** The sign-in page is for people who are not signed in yet. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionStore);
  const router = inject(Router);
  const user = session.user();
  if (user === null) {
    return true;
  }
  return router.createUrlTree([user.mfa_setup_required ? '/mfa-setup' : '/']);
};

/** Only for roles at least as strong as `needed` (a role may do everything the weaker ones may). */
export function roleGuard(needed: Role): CanActivateFn {
  return () => {
    const user = inject(SessionStore).user();
    const allowed = user !== null && ROLES.indexOf(user.role) >= ROLES.indexOf(needed);
    return allowed ? true : inject(Router).createUrlTree(['/']);
  };
}

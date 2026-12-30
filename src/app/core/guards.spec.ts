import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  type RouterStateSnapshot,
  Router,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { API, type UserOut } from '../api/types';
import { authGuard, guestGuard, roleGuard, signedInGuard } from './guards';
import { SessionStore } from './session-store';
import { tokenOut, userOut } from './testing';

describe('guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const at = (url: string) => ({ url }) as RouterStateSnapshot;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  async function signInAs(changes: Partial<UserOut>): Promise<void> {
    const done = TestBed.inject(SessionStore).signIn('asha', 'a password');
    TestBed.inject(HttpTestingController)
      .expectOne(`${API}/auth/login`)
      .flush(tokenOut('t', userOut(changes)));
    await done;
  }

  const run = (guard: typeof authGuard, url = '/bills') =>
    TestBed.runInInjectionContext(() => guard(route, at(url)));
  const target = (result: unknown): string =>
    TestBed.inject(Router).serializeUrl(result as UrlTree);

  it('sends someone who is not signed in to sign in and then back where they were going', () => {
    expect(target(run(authGuard, '/bills?x=1'))).toBe('/login?returnUrl=%2Fbills%3Fx%3D1');
    expect(target(run(signedInGuard, '/mfa-setup'))).toBe('/login?returnUrl=%2Fmfa-setup');
  });

  it('lets a signed-in person in', async () => {
    await signInAs({});

    expect(run(authGuard)).toBe(true);
    expect(run(signedInGuard)).toBe(true);
  });

  it('sends a person who must set up two-factor sign-in there, from everywhere but the setup page', async () => {
    await signInAs({ mfa_setup_required: true });

    expect(target(run(authGuard))).toBe('/mfa-setup');
    expect(run(signedInGuard, '/mfa-setup')).toBe(true);
  });

  it('keeps the sign-in page for people who are not signed in', async () => {
    expect(run(guestGuard)).toBe(true);

    await signInAs({});
    expect(target(run(guestGuard))).toBe('/');
  });

  it.each([
    ['viewer', 'viewer', true],
    ['viewer', 'operator', false],
    ['operator', 'operator', true],
    ['operator', 'admin', false],
    ['admin', 'viewer', true],
    ['admin', 'operator', true],
  ] as const)('a %s may open a page for %s: %s', async (role, needed, allowed) => {
    await signInAs({ role });

    const result = TestBed.runInInjectionContext(() => roleGuard(needed)(route, at('/users')));

    expect(result === true).toBe(allowed);
  });
});

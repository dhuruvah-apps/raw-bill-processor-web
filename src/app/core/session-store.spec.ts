import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API } from '../api/types';
import { SessionStore } from './session-store';
import { tokenOut, userOut } from './testing';

describe('SessionStore', () => {
  let http: HttpTestingController;
  let store: InstanceType<typeof SessionStore>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(SessionStore);
  });

  afterEach(() => http.verify());

  it('is signed in again when the browser still has a refresh cookie', async () => {
    const restored = store.restore();
    const request = http.expectOne(`${API}/auth/refresh`);
    expect(request.request.headers.get('X-GST-Client')).toBe('web'); // the API wants it with a cookie
    request.flush(tokenOut('fresh', userOut({ username: 'ravi' })));
    await restored;

    expect(store.signedIn()).toBe(true);
    expect(store.user()?.username).toBe('ravi');
    expect(store.token()).toBe('fresh');
  });

  it('is signed out when there is no valid refresh cookie', async () => {
    const restored = store.restore();
    http
      .expectOne(`${API}/auth/refresh`)
      .flush({ detail: 'There is no refresh token.' }, { status: 401, statusText: 'Unauthorized' });
    await restored;

    expect(store.signedIn()).toBe(false);
    expect(store.token()).toBeNull();
  });

  it('shares one refresh between calls made together, because a refresh token works once', async () => {
    const first = store.refresh();
    const second = store.refresh();
    http.expectOne(`${API}/auth/refresh`).flush(tokenOut());

    expect(await Promise.all([first, second])).toEqual([true, true]);
    const later = store.refresh(); // a later one is a new request
    http.expectOne(`${API}/auth/refresh`).flush(tokenOut('again'));
    await later;
    expect(store.token()).toBe('again');
  });

  it('asks for the cookie to carry the refresh token and signs in when no second step is needed', async () => {
    const result = store.signIn('asha', 'a password');
    const request = http.expectOne(`${API}/auth/login`);
    expect(request.request.body).toEqual({
      username: 'asha',
      password: 'a password',
      use_cookie: true,
    });
    request.flush(tokenOut());

    expect(await result).toEqual({ kind: 'signed-in' });
    expect(store.signedIn()).toBe(true);
  });

  it('asks for the second step instead of signing in, and finishes with the code', async () => {
    const result = store.signIn('asha', 'a password');
    http
      .expectOne(`${API}/auth/login`)
      .flush({ mfa_required: true, mfa_token: 'step-1', expires_in: 300 });

    expect(await result).toEqual({ kind: 'second-factor', mfaToken: 'step-1' });
    expect(store.signedIn()).toBe(false);

    const done = store.completeSecondFactor('step-1', '123456');
    const request = http.expectOne(`${API}/auth/login/totp`);
    expect(request.request.body).toEqual({ mfa_token: 'step-1', code: '123456', use_cookie: true });
    request.flush(tokenOut('after-code'));
    await done;
    expect(store.token()).toBe('after-code');
  });

  it('forgets the session on sign out even when the server cannot be reached', async () => {
    const signedIn = store.signIn('asha', 'a password');
    http.expectOne(`${API}/auth/login`).flush(tokenOut());
    await signedIn;

    const signedOut = store.signOut();
    http.expectOne(`${API}/auth/logout`).error(new ProgressEvent('error'));
    await expect(signedOut).rejects.toBeDefined();

    expect(store.signedIn()).toBe(false);
  });

  it('reloads who the user is after something about them changed', async () => {
    const signedIn = store.signIn('asha', 'a password');
    http.expectOne(`${API}/auth/login`).flush(tokenOut('t', userOut({ mfa_setup_required: true })));
    await signedIn;

    const reloaded = store.reloadUser();
    http
      .expectOne(`${API}/auth/me`)
      .flush(userOut({ mfa_setup_required: false, totp_enabled: true }));
    await reloaded;

    expect(store.user()).toMatchObject({ mfa_setup_required: false, totp_enabled: true });
    expect(store.token()).toBe('t');
  });
});

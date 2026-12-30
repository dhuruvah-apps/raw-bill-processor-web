import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { API } from '../api/types';
import { authInterceptor } from './auth-interceptor';
import { SessionStore } from './session-store';
import { tokenOut } from './testing';

describe('authInterceptor', () => {
  let ctrl: HttpTestingController;
  let http: HttpClient;
  let router: Router;

  /** The refresh is a promise, so what follows it happens a moment after the answer arrives: wait for the call to be made. */
  const retried = (url: string) => vi.waitFor(() => ctrl.expectOne(url));

  async function signIn(token = 'old'): Promise<void> {
    const store = TestBed.inject(SessionStore);
    const done = store.signIn('asha', 'a password');
    ctrl.expectOne(`${API}/auth/login`).flush(tokenOut(token));
    await done;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
    http = TestBed.inject(HttpClient);
    router = TestBed.inject(Router);
  });

  afterEach(() => ctrl.verify());

  it('puts the access token on calls to the API', async () => {
    await signIn();

    http.get(`${API}/bills`).subscribe();
    const request = ctrl.expectOne(`${API}/bills`);

    expect(request.request.headers.get('Authorization')).toBe('Bearer old');
    request.flush([]);
  });

  it('sends no token to anything but the API, nor to the calls that make a token', async () => {
    await signIn();

    http.get('/i18n/en.json').subscribe();
    http.get(`${API}/auth/oidc/status`).subscribe();
    const urls = ['/i18n/en.json', `${API}/auth/oidc/status`];

    for (const url of urls) {
      const request = ctrl.expectOne(url);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('refreshes once when the token has expired and repeats the call with the new one', async () => {
    await signIn();
    const received: unknown[] = [];

    http.get(`${API}/bills`).subscribe((value) => received.push(value));
    ctrl
      .expectOne(`${API}/bills`)
      .flush({ detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(`${API}/auth/refresh`).flush(tokenOut('new'));
    const retry = await retried(`${API}/bills`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush(['a bill']);

    expect(received).toEqual([['a bill']]);
  });

  it('lets calls that fail together wait for the same refresh', async () => {
    await signIn();

    http.get(`${API}/bills`).subscribe();
    http.get(`${API}/jobs`).subscribe();
    for (const request of ctrl.match(() => true)) {
      request.flush({}, { status: 401, statusText: 'Unauthorized' });
    }
    ctrl.expectOne(`${API}/auth/refresh`).flush(tokenOut('new')); // expectOne: a second refresh would fail here
    const retries = await Promise.all([retried(`${API}/bills`), retried(`${API}/jobs`)]);
    for (const retry of retries) {
      expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
      retry.flush([]);
    }
  });

  it('sends the person to sign in when the session cannot be refreshed', async () => {
    await signIn();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    let failure: unknown;

    http.get(`${API}/bills`).subscribe({ error: (error: unknown) => (failure = error) });
    ctrl.expectOne(`${API}/bills`).flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne(`${API}/auth/refresh`).flush({}, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(failure).toBeInstanceOf(HttpErrorResponse));

    expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
    expect(TestBed.inject(SessionStore).signedIn()).toBe(false);
  });

  it('sends the person to set up two-factor sign-in when the API says it must come first', async () => {
    await signIn();
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    http.get(`${API}/settings`).subscribe({ error: () => undefined });
    ctrl
      .expectOne(`${API}/settings`)
      .flush(
        { detail: { code: 'mfa_setup_required', message: 'Set up two-factor sign-in first.' } },
        { status: 403, statusText: 'Forbidden' },
      );

    expect(navigateByUrl).toHaveBeenCalledWith('/mfa-setup');
  });

  it('passes other failures on untouched', async () => {
    await signIn();
    let failure: unknown;

    http.get(`${API}/bills`).subscribe({ error: (error: unknown) => (failure = error) });
    ctrl
      .expectOne(`${API}/bills`)
      .flush({ detail: 'boom' }, { status: 500, statusText: 'Server Error' });

    expect((failure as HttpErrorResponse).status).toBe(500);
  });
});

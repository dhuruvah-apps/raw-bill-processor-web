import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { API, type JobOut } from '../api/types';
import { SessionStore } from '../core/session-store';
import { jobOut } from '../core/testing';
import { JobFeed } from './job-feed';
import { JobStore } from './job-store';

describe('JobStore', () => {
  let ctrl: HttpTestingController;
  let feed: Subject<JobOut>;
  let watch: ReturnType<typeof vi.fn<(id: string) => Subject<JobOut>>>;
  const canOperate = signal(true);

  /** The store looks for a job that is already running as soon as it is made. */
  function create(running: JobOut[] = []): InstanceType<typeof JobStore> {
    const store = TestBed.inject(JobStore);
    if (canOperate()) {
      ctrl.expectOne(`${API}/jobs`).flush(running);
    }
    return store;
  }

  beforeEach(() => {
    canOperate.set(true);
    feed = new Subject<JobOut>();
    watch = vi.fn<(id: string) => Subject<JobOut>>(() => feed);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: JobFeed, useValue: { watch } },
        { provide: SessionStore, useValue: { canOperate } },
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    ctrl.verify();
  });

  it('starts a job for a period, follows it, and counts it when it has finished', async () => {
    const store = create();

    const started = store.start('process', '11-2026');
    const request = ctrl.expectOne(`${API}/bills/process?period=11-2026`);
    expect(request.request.method).toBe('POST');
    request.flush(jobOut({ status: 'queued' }), { status: 202, statusText: 'Accepted' });
    await started;

    expect(watch).toHaveBeenCalledWith('j1');
    expect(store.running()).toBe(true);

    feed.next(jobOut({ messages: ['Reading INV-1.pdf'] }));
    expect(store.job()?.messages).toEqual(['Reading INV-1.pdf']);
    expect(store.completions()).toBe(0);

    feed.next(jobOut({ status: 'succeeded', result: { pending: 2 } }));
    feed.complete();
    expect(store.running()).toBe(false);
    expect(store.completions()).toBe(1);
  });

  it('retries the failed files without a period when none is chosen', async () => {
    const store = create();

    const started = store.start('retry', null);
    const request = ctrl.expectOne(`${API}/bills/retry`);
    request.flush(jobOut({ kind: 'retry-bills' }), { status: 202, statusText: 'Accepted' });
    await started;

    expect(store.job()?.kind).toBe('retry-bills');
  });

  it('shows the progress of the same job when it is already running', async () => {
    const store = create();

    const started = store.start('process', null);
    ctrl
      .expectOne(`${API}/bills/process`)
      .flush({ detail: { message: "A 'process-bills' job is already running.", job_id: 'j9' } }, { status: 409, statusText: 'Conflict' });
    await started;

    expect(watch).toHaveBeenCalledWith('j9');
    expect(store.error()).toBeNull();
  });

  it('says what is missing when the API refuses to start', async () => {
    const store = create();

    const started = store.start('process', null);
    ctrl
      .expectOne(`${API}/bills/process`)
      .flush({ detail: 'Set these first (PUT /settings/secrets): GEMINI_API_KEY' }, { status: 409, statusText: 'Conflict' });
    await started;

    expect(store.error()).toBe('Set these first (PUT /settings/secrets): GEMINI_API_KEY');
    expect(store.running()).toBe(false);
    expect(watch).not.toHaveBeenCalled();
  });

  it('picks up a bills job that is already running, as after a reload', async () => {
    const store = create([
      jobOut({ id: 'a', kind: 'send-reminders' }),
      jobOut({ id: 'b', status: 'succeeded' }),
      jobOut({ id: 'c', kind: 'retry-bills' }),
    ]);

    await vi.waitFor(() => {
      expect(watch).toHaveBeenCalledWith('c');
    });
    expect(watch).toHaveBeenCalledTimes(1);
    expect(store.running()).toBe(true);
  });

  it('does not ask a viewer for jobs', () => {
    canOperate.set(false);

    const store = create(); // the afterEach check fails if a request was made

    expect(store.job()).toBeNull();
  });

  it('drops a job the API no longer knows and says so', async () => {
    const store = create();
    const started = store.start('process', null);
    ctrl.expectOne(`${API}/bills/process`).flush(jobOut(), { status: 202, statusText: 'Accepted' });
    await started;

    feed.error(new HttpErrorResponse({ status: 404, error: { detail: 'There is no such job.' } }));

    expect(store.job()).toBeNull();
    expect(store.error()).toBe('There is no such job.');
    expect(store.running()).toBe(false);
  });
});

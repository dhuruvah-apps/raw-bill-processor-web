import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API } from '../api/types';
import { jobOut } from '../core/testing';
import { JobFeed } from './job-feed';

describe('JobFeed', () => {
  let ctrl: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    ctrl.verify();
  });

  it('asks again every moment until the job has finished, then stops', () => {
    const seen: string[] = [];
    const subscription = TestBed.inject(JobFeed)
      .watch('j1')
      .subscribe((job) => {
        seen.push(job.status);
      });

    vi.advanceTimersByTime(0);
    ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'queued' }));
    vi.advanceTimersByTime(1500);
    ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'running' }));
    vi.advanceTimersByTime(1500);
    ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'succeeded' }));

    expect(seen).toEqual(['queued', 'running', 'succeeded']);
    expect(subscription.closed).toBe(true);
    vi.advanceTimersByTime(10_000);
    ctrl.expectNone(`${API}/jobs/j1`);
  });

  it('tries a failed request again before giving up', () => {
    const seen: string[] = [];
    TestBed.inject(JobFeed)
      .watch('j1')
      .subscribe((job) => {
        seen.push(job.status);
      });

    vi.advanceTimersByTime(0);
    ctrl.expectOne(`${API}/jobs/j1`).flush(null, { status: 502, statusText: 'Bad Gateway' });
    vi.advanceTimersByTime(1500);
    ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'succeeded' }));

    expect(seen).toEqual(['succeeded']);
  });
});

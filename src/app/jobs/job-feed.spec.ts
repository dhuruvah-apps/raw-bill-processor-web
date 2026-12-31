import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API, type JobOut } from '../api/types';
import { SessionStore } from '../core/session-store';
import { jobOut } from '../core/testing';
import { JobFeed } from './job-feed';

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** One server-sent event, as the API writes it. */
const event = (job: JobOut): string => `event: job\ndata: ${JSON.stringify(job)}\n\n`;

/** A stream response whose body arrives in the given pieces, as the network may cut it anywhere. */
function stream(...pieces: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) {
        controller.enqueue(encoder.encode(piece));
      }
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

describe('JobFeed', () => {
  let ctrl: HttpTestingController;
  let fetchMock: ReturnType<typeof vi.fn<Fetch>>;
  const refresh = vi.fn<() => Promise<boolean>>();

  /** Watch a job, noting its statuses and whether the feed ended. */
  function watch(): { seen: string[]; state: { done: boolean } } {
    const seen: string[] = [];
    const state = { done: false };
    TestBed.inject(JobFeed)
      .watch('j1')
      .subscribe({
        next: (job) => {
          seen.push(job.status);
        },
        complete: () => {
          state.done = true;
        },
      });
    return { seen, state };
  }

  beforeEach(() => {
    fetchMock = vi.fn<Fetch>();
    vi.stubGlobal('fetch', fetchMock);
    refresh.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessionStore, useValue: { token: () => 'tok', refresh } },
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    ctrl.verify();
  });

  describe('with a stream', () => {
    it('reads the snapshots, whichever way the network cuts them, and ends with the finished job', async () => {
      const queued = event(jobOut({ status: 'queued' }));
      fetchMock.mockResolvedValue(
        stream(': keep-alive\n\n', queued.slice(0, 20), queued.slice(20) + event(jobOut({ messages: ['Reading INV-1.pdf'] })), event(jobOut({ status: 'succeeded' }))),
      );

      const { seen, state } = watch();
      await vi.waitFor(() => {
        expect(state.done).toBe(true);
      });

      expect(seen).toEqual(['queued', 'running', 'succeeded']);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(`${API}/jobs/j1/events`);
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
    });

    it('asks for a new token once when the old one has expired', async () => {
      refresh.mockResolvedValue(true);
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 })).mockResolvedValueOnce(stream(event(jobOut({ status: 'succeeded' }))));

      const { seen, state } = watch();
      await vi.waitFor(() => {
        expect(state.done).toBe(true);
      });

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(seen).toEqual(['succeeded']);
    });

    it('asks for the job itself when the stream breaks off before it has finished', async () => {
      fetchMock.mockResolvedValue(stream(event(jobOut({ status: 'running' }))));

      const { seen, state } = watch();
      await vi.waitFor(() => {
        ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'succeeded' }));
      });

      expect(seen).toEqual(['running', 'succeeded']);
      expect(state.done).toBe(true);
    });
  });

  describe('without a stream', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      fetchMock.mockResolvedValue(new Response(null, { status: 404 })); // an API that does not have /events
    });

    it('asks again every moment until the job has finished, then stops', async () => {
      const { seen, state } = watch();

      await vi.advanceTimersByTimeAsync(10);
      ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'queued' }));
      await vi.advanceTimersByTimeAsync(1500);
      ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'running' }));
      await vi.advanceTimersByTimeAsync(1500);
      ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'succeeded' }));

      expect(seen).toEqual(['queued', 'running', 'succeeded']);
      expect(state.done).toBe(true);
      await vi.advanceTimersByTimeAsync(10_000);
      ctrl.expectNone(`${API}/jobs/j1`);
    });

    it('tries a failed request again before giving up', async () => {
      const { seen } = watch();

      await vi.advanceTimersByTimeAsync(10);
      ctrl.expectOne(`${API}/jobs/j1`).flush(null, { status: 502, statusText: 'Bad Gateway' });
      await vi.advanceTimersByTimeAsync(1500);
      ctrl.expectOne(`${API}/jobs/j1`).flush(jobOut({ status: 'succeeded' }));

      expect(seen).toEqual(['succeeded']);
    });
  });
});

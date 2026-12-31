import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { countIn, isFinished } from './job-helpers';
import { JobStore } from './job-store';

/** The last lines of progress shown while a job runs (the API keeps up to 200). */
const RECENT = 8;

/** What the bills job is doing, its progress lines, and how it ended. */
@Component({
  selector: 'app-job-panel',
  imports: [TranslocoDirective, MatButtonModule, MatProgressBarModule],
  templateUrl: './job-panel.html',
  styleUrl: './job-panel.scss',
})
export class JobPanel {
  protected readonly jobs = inject(JobStore);

  protected readonly finished = computed(() => {
    const job = this.jobs.job();
    return job !== null && isFinished(job);
  });

  protected readonly recent = computed(() => (this.jobs.job()?.messages ?? []).slice(-RECENT));

  /** The text for a job that succeeded: how many bills now wait for review, and how many files still failed. */
  protected readonly summary = computed(() => {
    const job = this.jobs.job();
    if (job?.status !== 'succeeded') {
      return null;
    }
    const pending = countIn(job.result, 'pending');
    const failed = countIn(job.result, 'still_failed');
    if (pending === null) {
      return { key: 'jobs.done.plain', params: {} };
    }
    return job.kind === 'retry-bills' && failed !== null
      ? { key: 'jobs.done.retry-bills', params: { pending, failed } }
      : { key: 'jobs.done.process-bills', params: { pending } };
  });
}

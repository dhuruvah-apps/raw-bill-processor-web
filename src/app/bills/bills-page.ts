import { Component, effect, inject, input, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import type { BillOut } from '../api/types';
import { SessionStore } from '../core/session-store';
import { JobPanel } from '../jobs/job-panel';
import { JobStore } from '../jobs/job-store';
import { RupeesPipe, ShortDatePipe } from '../shared/format';
import { queryParams } from '../shared/http-helpers';
import { PeriodForm } from '../shared/period-form';
import { BillsStore, type StatusFilter } from './bills-store';

const STATUSES: readonly StatusFilter[] = ['PENDING', 'APPROVED', 'REJECTED', 'ALL'];

@Component({
  selector: 'app-bills-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    MatButtonModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatSelectModule,
    RupeesPipe,
    ShortDatePipe,
    JobPanel,
    PeriodForm,
  ],
  providers: [BillsStore],
  templateUrl: './bills-page.html',
  styleUrl: './bills-page.scss',
})
export class BillsPage {
  protected readonly store = inject(BillsStore);
  protected readonly jobs = inject(JobStore);
  protected readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  protected readonly statuses = STATUSES;
  private seenCompletions = this.jobs.completions();

  /** From the address (`?period=11-2026`), so a list can be linked to. */
  readonly period = input<string | undefined>(undefined);

  constructor() {
    effect(() => {
      this.store.setPeriod(this.period() ?? null);
    });
    // A job that finishes while this page is open has read new bills: show them.
    effect(() => {
      const completions = this.jobs.completions();
      if (completions !== this.seenCompletions) {
        this.seenCompletions = completions;
        untracked(() => {
          this.store.refresh();
        });
      }
    });
  }

  protected async startJob(kind: 'process' | 'retry'): Promise<void> {
    await this.jobs.start(kind, this.store.period());
  }

  protected choosePeriod(period: string | null): void {
    void this.router.navigate([], { queryParams: { period }, queryParamsHandling: 'merge' });
  }

  protected tax(bill: BillOut): number {
    return bill.cgst + bill.sgst + bill.igst + bill.cess;
  }

  /** The address of a bill, keeping the period the list is for. */
  protected queryFor(): Record<string, string | number> {
    return queryParams({ period: this.store.period() });
  }
}

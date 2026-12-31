import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { OverviewStore } from './overview-store';

const PRIORITIES = ['URGENT', 'ATTENTION', 'ON_TRACK', 'DONE'] as const;
const UPLOAD_STATUSES: readonly string[] = ['FOLDER_MISSING', 'PENDING_UPLOAD', 'IN_QUEUE', 'NEEDS_REVIEW', 'READY_FOR_STEP3'];
const FILING_STATUSES: readonly string[] = [
  'PENDING',
  'OVERDUE',
  'FILED_ON_TIME',
  'FILED_LATE',
  'READY_CLIENT_APPROVED',
  'READY_SNAPSHOT_FROZEN',
  'OPTIONAL',
  'PAY_IF_DUE',
];

/** ``FILED_ON_TIME`` as ``Filed on time``: a status code the texts do not know yet (the API may add some). */
export function humanize(code: string): string {
  const words = code.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

@Component({
  selector: 'app-overview-page',
  imports: [ReactiveFormsModule, TranslocoDirective, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule],
  providers: [OverviewStore],
  templateUrl: './overview-page.html',
  styleUrl: './overview-page.scss',
})
export class OverviewPage {
  protected readonly store = inject(OverviewStore);
  protected readonly priorities = PRIORITIES;
  protected readonly humanize = humanize;
  protected readonly isUploadStatus = (code: string): boolean => UPLOAD_STATUSES.includes(code);
  protected readonly isFilingStatus = (code: string): boolean => FILING_STATUSES.includes(code);

  protected readonly form = inject(NonNullableFormBuilder).group({
    period: ['', Validators.pattern(/^(0[1-9]|1[0-2])-20\d{2}$/)],
  });

  constructor() {
    this.store.load(null);
  }

  protected submit(): void {
    if (this.form.invalid) {
      return;
    }
    this.store.load(this.form.getRawValue().period || null);
  }
}

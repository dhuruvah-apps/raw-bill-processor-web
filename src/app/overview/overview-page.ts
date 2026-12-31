import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { PERIOD_PATTERN } from '../shared/period-helpers';
import { OverviewStore } from './overview-store';
import { humanize, isFilingStatus, isUploadStatus } from './overview-helpers';

const PRIORITIES = ['URGENT', 'ATTENTION', 'ON_TRACK', 'DONE'] as const;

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
  protected readonly isUploadStatus = isUploadStatus;
  protected readonly isFilingStatus = isFilingStatus;

  protected readonly form = inject(NonNullableFormBuilder).group({
    period: ['', Validators.pattern(PERIOD_PATTERN)],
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

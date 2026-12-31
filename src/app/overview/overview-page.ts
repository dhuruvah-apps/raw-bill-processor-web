import { Component, inject } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { PeriodForm } from '../shared/period-form';
import { humanize, isFilingStatus, isUploadStatus } from './overview-helpers';
import { OverviewStore } from './overview-store';

const PRIORITIES = ['URGENT', 'ATTENTION', 'ON_TRACK', 'DONE'] as const;

@Component({
  selector: 'app-overview-page',
  imports: [TranslocoDirective, MatProgressBarModule, PeriodForm],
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

  constructor() {
    this.store.load(null);
  }
}

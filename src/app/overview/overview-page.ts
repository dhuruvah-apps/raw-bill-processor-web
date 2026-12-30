import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { OverviewStore } from './overview-store';

const PRIORITIES = ['URGENT', 'ATTENTION', 'ON_TRACK', 'DONE'] as const;

/** ``FILED_ON_TIME`` as ``Filed on time``: the API's status codes, until they have words of their own. */
export function humanize(code: string): string {
  const words = code.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

@Component({
  selector: 'app-overview-page',
  imports: [
    ReactiveFormsModule,
    TranslocoDirective,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  providers: [OverviewStore],
  templateUrl: './overview-page.html',
  styleUrl: './overview-page.scss',
})
export class OverviewPage {
  protected readonly store = inject(OverviewStore);
  protected readonly priorities = PRIORITIES;
  protected readonly humanize = humanize;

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

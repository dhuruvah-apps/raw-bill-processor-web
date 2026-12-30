import { Component, effect, inject, input } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import type { BillOut } from '../api/types';
import { RupeesPipe, ShortDatePipe } from '../shared/format';
import { BillsStore, type StatusFilter } from './bills-store';

const STATUSES: readonly StatusFilter[] = ['PENDING', 'APPROVED', 'REJECTED', 'ALL'];

@Component({
  selector: 'app-bills-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    RupeesPipe,
    ShortDatePipe,
  ],
  providers: [BillsStore],
  templateUrl: './bills-page.html',
  styleUrl: './bills-page.scss',
})
export class BillsPage {
  protected readonly store = inject(BillsStore);
  private readonly router = inject(Router);
  protected readonly statuses = STATUSES;

  /** From the address (`?period=11-2026`), so a list can be linked to. */
  readonly period = input<string | undefined>(undefined);

  protected readonly form = inject(NonNullableFormBuilder).group({
    period: ['', Validators.pattern(/^(0[1-9]|1[0-2])-20\d{2}$/)],
  });

  constructor() {
    effect(() => {
      const period = this.period() ?? null;
      this.store.setPeriod(period);
      this.form.controls.period.setValue(period ?? '', { emitEvent: false });
    });
  }

  protected submitPeriod(): void {
    if (this.form.invalid) {
      return;
    }
    const period = this.form.getRawValue().period;
    void this.router.navigate([], { queryParams: { period: period || null }, queryParamsHandling: 'merge' });
  }

  protected tax(bill: BillOut): number {
    return bill.cgst + bill.sgst + bill.igst + bill.cess;
  }

  /** The address of a bill, keeping the period the list is for. */
  protected queryFor(): { period: string } | Record<string, never> {
    const period = this.store.period();
    return period === null ? {} : { period };
  }
}

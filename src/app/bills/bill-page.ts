import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import type { Role } from '../api/types';
import { SessionStore } from '../core/session-store';
import { RupeesPipe, ShortDatePipe } from '../shared/format';
import { BillStore } from './bill-store';
import { SourceViewer } from './source-viewer';

const ROLES: readonly Role[] = ['viewer', 'operator', 'admin'];

@Component({
  selector: 'app-bill-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    RupeesPipe,
    ShortDatePipe,
    SourceViewer,
  ],
  providers: [BillStore],
  templateUrl: './bill-page.html',
  styleUrl: './bill-page.scss',
})
export class BillPage {
  protected readonly store = inject(BillStore);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);

  /** From the address: `/bills/<hash>?period=11-2026`. */
  readonly hash = input.required<string>();
  readonly period = input<string | undefined>(undefined);

  protected readonly rejecting = signal(false);
  protected readonly reason = new FormControl('', { nonNullable: true });

  /** Deciding is for operators and admins, and only for a bill that has not been decided. */
  protected readonly canDecide = computed(() => {
    const role = this.session.user()?.role;
    const operator = role !== undefined && ROLES.indexOf(role) >= ROLES.indexOf('operator');
    return operator && this.store.bill()?.approval_status === 'PENDING';
  });

  constructor() {
    effect(() => this.store.load({ hash: this.hash(), period: this.period() ?? null }));
  }

  protected async approve(): Promise<void> {
    if ((await this.store.decide('APPROVED', '')) !== null) {
      await this.goToNext();
    }
  }

  protected async reject(): Promise<void> {
    if ((await this.store.decide('REJECTED', this.reason.value.trim())) !== null) {
      this.rejecting.set(false);
      this.reason.reset();
      await this.goToNext();
    }
  }

  /** Confirming gives the bill a new hash, so the address moves to it. */
  protected async confirmRates(): Promise<void> {
    const bill = await this.store.confirmRates();
    if (bill !== null && bill.record_hash !== this.hash()) {
      await this.router.navigate(['/bills', bill.record_hash], { queryParamsHandling: 'preserve', replaceUrl: true });
    }
  }

  protected async goToNext(): Promise<void> {
    const next = await this.store.nextWaiting();
    await this.router.navigate(next === null ? ['/bills'] : ['/bills', next], { queryParamsHandling: 'preserve' });
  }

  protected tax(): number {
    const bill = this.store.bill();
    return bill === null ? 0 : bill.cgst + bill.sgst + bill.igst + bill.cess;
  }
}

import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import type { BillEditIn, BillOut } from '../api/types';
import { API } from '../api/types';
import { SessionStore } from '../core/session-store';
import { JobStore } from '../jobs/job-store';
import { BillFacts } from '../shared/bill-facts';
import { queryParams } from '../shared/http-helpers';
import { SourceViewer } from '../shared/source-viewer';
import { BillEditForm } from './bill-edit-form';
import { ZERO_TAX_KINDS, isNoTaxSale } from './bill-helpers';
import { BillStore } from './bill-store';

@Component({
  selector: 'app-bill-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    BillEditForm,
    BillFacts,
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
  protected readonly jobs = inject(JobStore);

  /** From the address: `/bills/<hash>?period=11-2026`. */
  readonly hash = input.required<string>();
  readonly period = input<string | undefined>(undefined);

  protected readonly rejecting = signal(false);
  protected readonly editing = signal(false);
  /** Nothing is saved while a change is on its way, or while bills are being read (the API refuses writes then). */
  protected readonly blocked = computed(() => this.store.busy() || this.jobs.running());
  protected readonly reason = new FormControl('', { nonNullable: true });

  /** Deciding and editing are for operators and admins, and only for a bill that has not been decided. */
  protected readonly canDecide = computed(() => this.session.canOperate() && this.store.bill()?.approval_status === 'PENDING');

  protected readonly zeroTaxKinds = ZERO_TAX_KINDS;
  /** A sale with no GST is asked what kind it is, because it cannot be approved before. */
  protected readonly asksZeroTaxKind = computed(() => {
    const bill = this.store.bill();
    return this.canDecide() && bill !== null && isNoTaxSale(bill);
  });

  /** Where the original file of this bill is served, and the period it is looked up in. */
  protected readonly sourceUrl = computed(() => `${API}/bills/${encodeURIComponent(this.store.bill()?.record_hash ?? this.hash())}/source`);
  protected readonly sourceParams = computed(() => queryParams({ period: this.period() ?? null }));

  constructor() {
    effect(() => {
      this.store.load({ hash: this.hash(), period: this.period() ?? null });
      untracked(() => {
        this.editing.set(false);
      });
    });
  }

  /** Saving may give the bill a new hash (a new GSTIN or invoice number), so the address moves to it. */
  protected async save(edit: BillEditIn): Promise<void> {
    const bill = await this.store.edit(edit);
    if (bill !== null) {
      this.editing.set(false);
      await this.followHash(bill);
    }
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
    if (bill !== null) {
      await this.followHash(bill);
    }
  }

  /** Choosing gives the bill a new hash if the API says so, so the address moves to it. */
  protected async chooseZeroTaxKind(kind: string): Promise<void> {
    const bill = await this.store.setZeroTaxKind(kind);
    if (bill !== null) {
      await this.followHash(bill);
    }
  }

  private async followHash(bill: BillOut): Promise<void> {
    if (bill.record_hash !== this.hash()) {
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

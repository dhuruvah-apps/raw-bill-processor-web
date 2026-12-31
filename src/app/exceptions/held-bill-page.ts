import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

import { API, type HeldBillOut, type ReleaseIn } from '../api/types';
import { SessionStore } from '../core/session-store';
import { JobStore } from '../jobs/job-store';
import { BillEditForm } from '../bills/bill-edit-form';
import { BillFacts } from '../shared/bill-facts';
import { queryParams } from '../shared/http-helpers';
import { ReasonDialog, type ReasonDialogData } from '../shared/reason-dialog';
import { SourceViewer } from '../shared/source-viewer';
import { ExceptionsStore } from './exceptions-store';
import { MoveDialog, type MoveDialogData } from './move-dialog';

@Component({
  selector: 'app-held-bill-page',
  imports: [RouterLink, TranslocoDirective, MatButtonModule, MatProgressBarModule, BillEditForm, BillFacts, SourceViewer],
  providers: [ExceptionsStore],
  templateUrl: './held-bill-page.html',
  styleUrl: './held-bill-page.scss',
})
export class HeldBillPage {
  protected readonly store = inject(ExceptionsStore);
  protected readonly session = inject(SessionStore);
  protected readonly jobs = inject(JobStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);

  /** From the address: `/exceptions/bills/<client>/<hash>?period=11-2026`. */
  readonly clientCode = input.required<string>();
  readonly hash = input.required<string>();
  readonly period = input<string | undefined>(undefined);

  protected readonly held = computed(() =>
    this.store.held().find((item) => item.client_code === this.clientCode() && item.record_hash === this.hash()),
  );
  /** The bill is being corrected, to be released to review. */
  protected readonly editing = signal(false);
  /** Why it was held back, one reason to a line. */
  protected readonly reasons = computed(() => (this.held()?.reason_text ?? '').split('; ').filter((reason) => reason !== ''));
  /** Nothing is sent while a change is on its way, or while bills are being read (the API refuses writes then). */
  protected readonly blocked = computed(() => this.store.busy() || this.jobs.running());
  protected readonly sourceUrl = computed(
    () => `${API}/exceptions/bills/${encodeURIComponent(this.clientCode())}/${encodeURIComponent(this.hash())}/source`,
  );
  protected readonly sourceParams = computed(() => queryParams({ period: this.period() ?? null }));
  protected readonly listQuery = computed(() => queryParams({ period: this.period() ?? null }));

  constructor() {
    effect(() => {
      this.store.setPeriod(this.period() ?? null);
    });
  }

  /** Correct and release the bill. It goes to review, so the page moves to it. A bill the API still refuses stays here, with the reasons. */
  protected async release(held: HeldBillOut, edit: ReleaseIn): Promise<void> {
    const released = await this.store.release(held, edit);
    if (released !== undefined) {
      this.tell(this.transloco.translate('exceptions.release.done'));
      await this.router.navigate(['/bills', released.record_hash], { queryParams: this.listQuery() });
    }
  }

  protected async move(held: HeldBillOut): Promise<void> {
    await this.store.loadTargets();
    const targets = this.store.targets().filter((target) => target.client_code !== held.client_code);
    const code = await firstValueFrom(this.dialog.open<MoveDialog, MoveDialogData, string>(MoveDialog, { data: { held, targets } }).afterClosed());
    if (code === undefined) {
      return;
    }
    const moved = await this.store.move(held, code);
    if (moved !== undefined) {
      const key = moved.released ? 'exceptions.move.doneReview' : 'exceptions.move.doneHeld';
      this.tell(this.transloco.translate(key, { target: moved.target_code, reasons: moved.reasons.join('; ') }));
      await this.leave();
    }
  }

  protected async discard(held: HeldBillOut): Promise<void> {
    const reason = await firstValueFrom(
      this.dialog.open<ReasonDialog, ReasonDialogData, string>(ReasonDialog, { data: { prefix: 'exceptions.discardBill' } }).afterClosed(),
    );
    if (reason !== undefined && (await this.store.discard(held, reason))) {
      this.tell(this.transloco.translate('exceptions.discardBill.done'));
      await this.leave();
    }
  }

  private tell(message: string): void {
    this.snackBar.open(message, this.transloco.translate('exceptions.close'), { duration: 10000 });
  }

  private async leave(): Promise<void> {
    await this.router.navigate(['/exceptions'], { queryParams: this.listQuery() });
  }
}

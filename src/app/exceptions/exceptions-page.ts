import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

import { API, type FailedFileOut } from '../api/types';
import { SessionStore } from '../core/session-store';
import { JobStore } from '../jobs/job-store';
import { queryParams } from '../shared/http-helpers';
import { PeriodForm } from '../shared/period-form';
import { ReasonDialog, type ReasonDialogData } from '../shared/reason-dialog';
import { SourceViewer } from '../shared/source-viewer';
import { fileKey } from './exceptions-helpers';
import { ExceptionsStore } from './exceptions-store';

@Component({
  selector: 'app-exceptions-page',
  imports: [RouterLink, TranslocoDirective, MatButtonModule, MatProgressBarModule, PeriodForm, SourceViewer],
  providers: [ExceptionsStore],
  templateUrl: './exceptions-page.html',
  styleUrl: './exceptions-page.scss',
})
export class ExceptionsPage {
  protected readonly store = inject(ExceptionsStore);
  protected readonly session = inject(SessionStore);
  protected readonly jobs = inject(JobStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);

  /** From the address: `/exceptions?period=11-2026&tab=files`. */
  readonly period = input<string | undefined>(undefined);
  readonly tab = input<string | undefined>(undefined);

  protected readonly current = computed(() => (this.tab() === 'files' ? 'files' : 'held'));
  /** The failed file whose original is shown under it. */
  protected readonly shown = signal<string | null>(null);
  /** Nothing is sent while a change is on its way, or while bills are being read (the API refuses writes then). */
  protected readonly blocked = computed(() => this.store.busy() || this.jobs.running());
  protected readonly fileKey = fileKey;

  constructor() {
    effect(() => {
      this.store.setPeriod(this.period() ?? null);
    });
  }

  protected choosePeriod(period: string | null): void {
    void this.router.navigate([], { queryParams: { period }, queryParamsHandling: 'merge' });
  }

  /** The address of a held bill's page, keeping the period the list is for. */
  protected readonly listQuery = computed(() => queryParams({ period: this.store.period() }));

  protected toggle(file: FailedFileOut): void {
    const key = fileKey(file);
    this.shown.set(this.shown() === key ? null : key);
  }

  protected fileUrl(file: FailedFileOut): string {
    return `${API}/exceptions/files/${encodeURIComponent(file.client_code)}/source`;
  }

  protected fileParams(file: FailedFileOut): Record<string, string | number> {
    return queryParams({ source_file: file.source_file, period: this.store.period() });
  }

  protected async discard(file: FailedFileOut): Promise<void> {
    const reason = await firstValueFrom(
      this.dialog.open<ReasonDialog, ReasonDialogData, string>(ReasonDialog, { data: { prefix: 'exceptions.discardFile' } }).afterClosed(),
    );
    if (reason !== undefined && (await this.store.discardFile(file, reason))) {
      this.shown.set(null);
      this.snackBar.open(this.transloco.translate('exceptions.discardFile.done'), this.transloco.translate('exceptions.close'), { duration: 6000 });
    }
  }
}

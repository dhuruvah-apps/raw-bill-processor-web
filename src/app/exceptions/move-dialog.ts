import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoDirective } from '@jsverse/transloco';

import type { HeldBillOut, MoveTarget } from '../api/types';
import { matchKind } from './exceptions-helpers';

export interface MoveDialogData {
  held: HeldBillOut;
  targets: MoveTarget[];
}

/** Asks which client a held bill belongs to. Closes with that client's code, or with nothing when cancelled. */
@Component({
  selector: 'app-move-dialog',
  imports: [TranslocoDirective, MatButtonModule, MatDialogModule, MatFormFieldModule, MatSelectModule],
  templateUrl: './move-dialog.html',
  styleUrl: './move-dialog.scss',
})
export class MoveDialog {
  protected readonly data = inject<MoveDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<MoveDialog, string>>(MatDialogRef);

  /** The client whose GSTIN is printed on the bill is offered first. */
  protected readonly chosen = signal<string | null>(
    this.data.targets.some((target) => target.client_code === this.data.held.suggested_target) ? this.data.held.suggested_target : null,
  );

  protected target(): MoveTarget | undefined {
    return this.data.targets.find((target) => target.client_code === this.chosen());
  }

  protected match(): 'buyer' | 'seller' | 'none' | null {
    const target = this.target();
    return target === undefined ? null : matchKind(this.data.held, target);
  }

  protected confirm(): void {
    const code = this.chosen();
    if (code !== null) {
      this.ref.close(code);
    }
  }
}

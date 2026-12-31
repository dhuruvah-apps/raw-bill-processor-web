import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoDirective } from '@jsverse/transloco';

/** The texts of a dialog that asks for a reason: `<prefix>.title`, `.note`, `.label` and `.confirm` in the language files. */
export interface ReasonDialogData {
  prefix: string;
}

/** Asks why, before something is thrown away. Closes with the reason (never empty), or with nothing when cancelled. */
@Component({
  selector: 'app-reason-dialog',
  imports: [ReactiveFormsModule, TranslocoDirective, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  templateUrl: './reason-dialog.html',
  styleUrl: './reason-dialog.scss',
})
export class ReasonDialog {
  protected readonly data = inject<ReasonDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ReasonDialog, string>>(MatDialogRef);

  protected readonly reason = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] });

  protected confirm(): void {
    const reason = this.reason.value.trim();
    if (reason !== '') {
      this.ref.close(reason);
    }
  }
}

import { Component, computed, input, output, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoDirective } from '@jsverse/transloco';

import type { ReleaseIn } from '../api/types';
import {
  AMOUNT_FIELDS,
  ITEM_FIELDS,
  NO_ITEM,
  TEXT_FIELDS,
  editOf,
  itemValuesOf,
  valuesOf,
  type AmountField,
  type EditableBill,
  type ItemField,
  type TextField,
} from './bill-edit';
import { detailsOf, row } from './bill-edit-form-helpers';

const NOTE_TYPES: readonly string[] = ['CRN', 'DBN'];
const ORIGINAL_FIELDS: readonly TextField[] = ['original_invoice_no', 'original_invoice_date'];

/**
 * The form to correct a bill: its details, amounts and line items. It only builds the edit; the page sends it.
 * For a bill held back at intake (`release`) it also asks whether the bill is a sale or a purchase, and an edit with no change
 * can still be sent, because the API checks the bill again before it lets it into review.
 */
@Component({
  selector: 'app-bill-edit-form',
  imports: [ReactiveFormsModule, TranslocoDirective, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './bill-edit-form.html',
  styleUrl: './bill-edit-form.scss',
})
export class BillEditForm {
  readonly bill = input.required<EditableBill>();
  readonly mode = input<'edit' | 'release'>('edit');
  readonly busy = input(false);
  /** Why the last save was refused. */
  readonly error = input<string | null>(null);
  /** What is still wrong, one reason to a line, when the API refused to release the bill. */
  readonly reasons = input<readonly string[]>([]);

  readonly saved = output<ReleaseIn>();
  readonly cancelled = output();

  protected readonly amountFields: readonly AmountField[] = AMOUNT_FIELDS;
  protected readonly itemFields: readonly ItemField[] = ITEM_FIELDS;
  protected readonly nothingChanged = signal(false);
  protected readonly releasing = computed(() => this.mode() === 'release');

  protected readonly form = computed(() => {
    const bill = this.bill();
    return new FormGroup({
      values: detailsOf(valuesOf(bill)),
      items: new FormArray(itemValuesOf(bill).map(row)),
      confirm: new FormControl(false, { nonNullable: true }),
      direction: new FormControl(bill.supply_direction, { nonNullable: true }),
    });
  });

  /** The text fields to show: a credit or debit note also has the invoice it corrects. */
  protected readonly textFields = computed<readonly TextField[]>(() => {
    const note = NOTE_TYPES.includes(this.bill().voucher_type);
    return TEXT_FIELDS.filter((field) => field !== 'against_b2cl' && (note || !ORIGINAL_FIELDS.includes(field)));
  });

  /** Whether a note to an unregistered buyer lands in Table 9B (CDNUR) or with B2CS depends on this answer. */
  protected readonly asksAgainstB2cl = computed(() => {
    const bill = this.bill();
    return NOTE_TYPES.includes(bill.voucher_type) && bill.counterparty_gstin === '' && bill.supply_direction !== 'PURCHASE';
  });

  protected addItem(): void {
    this.form().controls.items.push(row(NO_ITEM));
  }

  protected removeItem(index: number): void {
    this.form().controls.items.removeAt(index);
  }

  protected save(): void {
    const { values, items, confirm, direction } = this.form().getRawValue();
    const releasing = this.releasing();
    const edit = editOf(this.bill(), values, items, confirm, releasing ? direction : undefined);
    const toSend: ReleaseIn | null = edit ?? (releasing ? { changes: {}, confirm_guess: false } : null);
    this.nothingChanged.set(toSend === null);
    if (toSend !== null) {
      this.saved.emit(toSend);
    }
  }
}

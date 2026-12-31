import { Component, computed, input, output, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoDirective } from '@jsverse/transloco';

import type { BillEditIn, BillOut } from '../api/types';
import {
  AMOUNT_FIELDS,
  ITEM_FIELDS,
  TEXT_FIELDS,
  editOf,
  itemValuesOf,
  valuesOf,
  type AmountField,
  type ItemField,
  type TextField,
} from './bill-edit';

const NOTE_TYPES: readonly string[] = ['CRN', 'DBN'];
const ORIGINAL_FIELDS: readonly TextField[] = ['original_invoice_no', 'original_invoice_date'];

type Row = FormGroup<Record<ItemField, FormControl<string>>>;

function controls<K extends string>(keys: readonly K[], value: (key: K) => string): Record<K, FormControl<string>> {
  return Object.fromEntries(keys.map((key) => [key, new FormControl(value(key), { nonNullable: true })])) as Record<K, FormControl<string>>;
}

function row(value: (field: ItemField) => string): Row {
  return new FormGroup(controls(ITEM_FIELDS, value));
}

/** The form to correct a bill: its details, amounts and line items. It only builds the edit; the page sends it. */
@Component({
  selector: 'app-bill-edit-form',
  imports: [ReactiveFormsModule, TranslocoDirective, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './bill-edit-form.html',
  styleUrl: './bill-edit-form.scss',
})
export class BillEditForm {
  readonly bill = input.required<BillOut>();
  readonly busy = input(false);
  /** Why the last save was refused. */
  readonly error = input<string | null>(null);

  readonly saved = output<BillEditIn>();
  readonly cancelled = output<void>();

  protected readonly amountFields: readonly AmountField[] = AMOUNT_FIELDS;
  protected readonly itemFields: readonly ItemField[] = ITEM_FIELDS;
  protected readonly nothingChanged = signal(false);

  protected readonly form = computed(() => {
    const bill = this.bill();
    const values = valuesOf(bill);
    return new FormGroup({
      values: new FormGroup(controls([...TEXT_FIELDS, ...AMOUNT_FIELDS], (field) => values[field])),
      items: new FormArray(itemValuesOf(bill).map((item) => row((field) => item[field]))),
      confirm: new FormControl(false, { nonNullable: true }),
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
    this.form().controls.items.push(row(() => ''));
  }

  protected removeItem(index: number): void {
    this.form().controls.items.removeAt(index);
  }

  protected save(): void {
    const { values, items, confirm } = this.form().getRawValue();
    const edit = editOf(this.bill(), values, items, confirm);
    this.nothingChanged.set(edit === null);
    if (edit !== null) {
      this.saved.emit(edit);
    }
  }
}

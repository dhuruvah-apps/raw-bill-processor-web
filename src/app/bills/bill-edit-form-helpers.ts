import { FormControl, FormGroup } from '@angular/forms';

import type { BillValues, ItemValues } from './bill-edit';

function text(value: string): FormControl<string> {
  return new FormControl(value, { nonNullable: true });
}

/** The controls of one line item, filled with its values. */
export function row(item: ItemValues) {
  return new FormGroup({
    item_description: text(item.item_description),
    hsn_sac: text(item.hsn_sac),
    quantity: text(item.quantity),
    unit: text(item.unit),
    rate: text(item.rate),
    taxable_value: text(item.taxable_value),
    tax_rate: text(item.tax_rate),
  });
}

/** The controls of the bill's details and amounts, filled with its values. */
export function detailsOf(values: BillValues) {
  return new FormGroup({
    counterparty_gstin: text(values.counterparty_gstin),
    counterparty_name: text(values.counterparty_name),
    invoice_no: text(values.invoice_no),
    invoice_date: text(values.invoice_date),
    pos_state_code: text(values.pos_state_code),
    hsn_sac: text(values.hsn_sac),
    original_invoice_no: text(values.original_invoice_no),
    original_invoice_date: text(values.original_invoice_date),
    against_b2cl: text(values.against_b2cl),
    taxable_value: text(values.taxable_value),
    cgst: text(values.cgst),
    sgst: text(values.sgst),
    igst: text(values.igst),
    cess: text(values.cess),
    grand_total: text(values.grand_total),
  });
}

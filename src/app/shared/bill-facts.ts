import { Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import type { LineItemOut } from '../api/types';
import { RupeesPipe, ShortDatePipe } from './format';

/** What the bill shows of itself: the parts a pending bill and a held bill have in common. */
export interface BillFactsData {
  counterparty_name: string;
  counterparty_gstin: string;
  invoice_date: string;
  supply_direction: string;
  voucher_type: string;
  pos_state_code: string;
  hsn_sac: string;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
  grand_total: number;
  items: LineItemOut[];
  original_invoice_no?: string;
  original_invoice_date?: string;
  against_b2cl?: string;
  zero_tax_kind?: string;
}

/** The party, dates, amounts and line items of a bill, read only. */
@Component({
  selector: 'app-bill-facts',
  imports: [TranslocoDirective, RupeesPipe, ShortDatePipe],
  templateUrl: './bill-facts.html',
  styleUrl: './bill-facts.scss',
})
export class BillFacts {
  readonly bill = input.required<BillFactsData>();
}

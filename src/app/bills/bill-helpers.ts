/** The kinds of sale with no GST, as the API names them (reported in Table 8 of GSTR-1). */
export const ZERO_TAX_KINDS = ['NIL', 'EXEMPT', 'NONGST'] as const;
export type ZeroTaxKind = (typeof ZERO_TAX_KINDS)[number];

interface TaxedBill {
  supply_direction: string;
  voucher_type: string;
  taxable_value: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
}

/** A sales invoice with a taxable value and no tax at all: it cannot be approved until its kind is chosen. */
export function isNoTaxSale(bill: TaxedBill): boolean {
  return bill.supply_direction === 'SALES' && bill.voucher_type === 'INV' && bill.taxable_value > 0 && bill.cgst === 0 && bill.sgst === 0 && bill.igst === 0 && bill.cess === 0;
}

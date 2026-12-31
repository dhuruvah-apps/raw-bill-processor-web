import type { ReleaseIn } from '../api/types';
import type { BillFactsData } from '../shared/bill-facts';

/** A bill the edit form can correct: a pending bill, or one held back at intake. */
export interface EditableBill extends BillFactsData {
  invoice_no: string;
  needs_confirmation?: boolean;
}

/** What may be corrected: the same details for a pending bill and a held one (a held bill may also be given its direction). */
export type Changes = NonNullable<ReleaseIn['changes']>;
export type ItemIn = NonNullable<ReleaseIn['items']>[number];

export const TEXT_FIELDS = [
  'counterparty_gstin',
  'counterparty_name',
  'invoice_no',
  'invoice_date',
  'pos_state_code',
  'hsn_sac',
  'original_invoice_no',
  'original_invoice_date',
  'against_b2cl',
] as const satisfies readonly (keyof Changes & keyof EditableBill)[];

export const AMOUNT_FIELDS = ['taxable_value', 'cgst', 'sgst', 'igst', 'cess', 'grand_total'] as const satisfies readonly (keyof Changes &
  keyof EditableBill)[];

export type TextField = (typeof TEXT_FIELDS)[number];
export type AmountField = (typeof AMOUNT_FIELDS)[number];

/** What the edit form holds: every detail as the person sees and types it. */
export type BillValues = Record<TextField | AmountField, string>;

export const ITEM_FIELDS = ['item_description', 'hsn_sac', 'quantity', 'unit', 'rate', 'taxable_value', 'tax_rate'] as const satisfies readonly (keyof ItemIn)[];
export type ItemField = (typeof ITEM_FIELDS)[number];
export type ItemValues = Record<ItemField, string>;

const NUMBER_TOLERANCE = 0.005;
const NUMERIC_ITEM_FIELDS: readonly ItemField[] = ['quantity', 'rate', 'taxable_value', 'tax_rate'];

export function valuesOf(bill: EditableBill): BillValues {
  return {
    counterparty_gstin: bill.counterparty_gstin,
    counterparty_name: bill.counterparty_name,
    invoice_no: bill.invoice_no,
    invoice_date: bill.invoice_date,
    pos_state_code: bill.pos_state_code,
    hsn_sac: bill.hsn_sac,
    original_invoice_no: bill.original_invoice_no ?? '',
    original_invoice_date: bill.original_invoice_date ?? '',
    against_b2cl: bill.against_b2cl ?? '',
    taxable_value: bill.taxable_value.toFixed(2),
    cgst: bill.cgst.toFixed(2),
    sgst: bill.sgst.toFixed(2),
    igst: bill.igst.toFixed(2),
    cess: bill.cess.toFixed(2),
    grand_total: bill.grand_total.toFixed(2),
  };
}

export const NO_ITEM: ItemValues = {
  item_description: '',
  hsn_sac: '',
  quantity: '',
  unit: '',
  rate: '',
  taxable_value: '',
  tax_rate: '',
};

export function itemValuesOf(bill: EditableBill): ItemValues[] {
  return bill.items.map((item) => ({
    item_description: item.item_description,
    hsn_sac: item.hsn_sac,
    quantity: String(item.quantity),
    unit: item.unit,
    rate: String(item.rate),
    taxable_value: item.taxable_value.toFixed(2),
    tax_rate: String(item.tax_rate),
  }));
}

/** A typed amount as a number; blank is zero, as the API reads it. `null` for text that is not a number. */
function amountOf(text: string): number | null {
  const cleaned = text.replace(/,/g, '').trim();
  if (cleaned === '') {
    return 0;
  }
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

/** Text that is not a number counts as changed, so the API can say what is wrong with it. */
function sameAmount(old: number, typed: string): boolean {
  const number = amountOf(typed);
  return number !== null && Math.abs(old - number) < NUMBER_TOLERANCE;
}

function oldItemValue(item: EditableBill['items'][number], field: ItemField): string | number {
  return item[field];
}

function itemsDiffer(bill: EditableBill, items: readonly ItemValues[]): boolean {
  if (bill.items.length !== items.length) {
    return true;
  }
  return items.some((typed, index) =>
    ITEM_FIELDS.some((field) => {
      const old = oldItemValue(bill.items[index], field);
      return NUMERIC_ITEM_FIELDS.includes(field) ? !sameAmount(Number(old), typed[field]) : typed[field].trim() !== old;
    }),
  );
}

function isBlank(item: ItemValues): boolean {
  return ITEM_FIELDS.every((field) => item[field].trim() === '');
}

/**
 * The edit to send: only what the person changed (the API leaves the rest alone), the whole list of items when they
 * changed, and the confirmation of guessed rates. A held bill may also be given its direction (sale or purchase), which
 * a pending bill cannot be. `null` when there is nothing to send.
 */
export function editOf(
  bill: EditableBill,
  values: BillValues,
  typedItems: readonly ItemValues[],
  confirmGuess: boolean,
  direction?: string,
): ReleaseIn | null {
  const changes: Changes = {};
  for (const field of TEXT_FIELDS) {
    if (values[field].trim() !== (bill[field] ?? '')) {
      changes[field] = values[field].trim();
    }
  }
  for (const field of AMOUNT_FIELDS) {
    if (!sameAmount(bill[field], values[field])) {
      changes[field] = values[field].trim();
    }
  }
  if ((direction === 'SALES' || direction === 'PURCHASE') && direction !== bill.supply_direction) {
    changes.supply_direction = direction;
  }

  const items = typedItems.filter((item) => !isBlank(item));
  const edit: ReleaseIn = { changes, confirm_guess: confirmGuess };
  if (itemsDiffer(bill, items)) {
    edit.items = items.map((item) => ({
      item_description: item.item_description.trim(),
      hsn_sac: item.hsn_sac.trim(),
      quantity: item.quantity.trim() || '0',
      unit: item.unit.trim(),
      rate: item.rate.trim() || '0',
      taxable_value: item.taxable_value.trim() || '0',
      tax_rate: item.tax_rate.trim() || '0',
    }));
  }
  return Object.keys(changes).length === 0 && edit.items === undefined && !confirmGuess ? null : edit;
}

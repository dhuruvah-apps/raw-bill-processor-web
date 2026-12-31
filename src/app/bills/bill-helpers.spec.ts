import { billOut } from '../core/testing';
import { isNoTaxSale } from './bill-helpers';

describe('isNoTaxSale', () => {
  const noTax = { supply_direction: 'SALES', voucher_type: 'INV', igst: 0 };

  it('is true for a sales invoice with a value and no tax', () => {
    expect(isNoTaxSale(billOut(noTax))).toBe(true);
  });

  it('is false when there is any tax, or no taxable value', () => {
    expect(isNoTaxSale(billOut({ ...noTax, cess: 1 }))).toBe(false);
    expect(isNoTaxSale(billOut({ ...noTax, taxable_value: 0 }))).toBe(false);
  });

  it('is false for a purchase, a note, or a bill whose direction is not known', () => {
    expect(isNoTaxSale(billOut({ ...noTax, supply_direction: 'PURCHASE' }))).toBe(false);
    expect(isNoTaxSale(billOut({ ...noTax, voucher_type: 'CRN' }))).toBe(false);
    expect(isNoTaxSale(billOut({ ...noTax, supply_direction: '' }))).toBe(false);
  });
});

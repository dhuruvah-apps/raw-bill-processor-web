import { billOut, heldBillOut } from '../core/testing';
import { editOf, itemValuesOf, valuesOf, type ItemValues } from './bill-edit';

const item = { item_description: 'Rice', hsn_sac: '1006', quantity: 10, unit: 'KG', rate: 50, taxable_value: 500, tax_rate: 5, cgst: 0, sgst: 0, igst: 25, cess: 0 };
const bill = billOut({ items: [item] });

function blank(): ItemValues {
  return { item_description: '', hsn_sac: '', quantity: '', unit: '', rate: '', taxable_value: '', tax_rate: '' };
}

describe('editOf for a held bill', () => {
  const held = heldBillOut({ supply_direction: '' });

  it('works with a bill that has no credit or debit note details, and sends nothing for no change', () => {
    expect(editOf(held, valuesOf(held), itemValuesOf(held), false)).toBeNull();
    expect(editOf(held, valuesOf(held), itemValuesOf(held), false, '')).toBeNull();
  });

  it('sends the direction the person chose, and only a real choice', () => {
    expect(editOf(held, valuesOf(held), itemValuesOf(held), false, 'SALES')).toEqual({ changes: { supply_direction: 'SALES' }, confirm_guess: false });
    expect(editOf(heldBillOut({ supply_direction: 'PURCHASE' }), valuesOf(held), itemValuesOf(held), false, 'PURCHASE')).toBeNull();
    expect(editOf(held, valuesOf(held), itemValuesOf(held), false, 'BOTH')).toBeNull();
  });

  it('sends the corrected invoice number with the direction', () => {
    const edit = editOf(held, { ...valuesOf(held), invoice_no: ' INV-5 ' }, itemValuesOf(held), false, 'PURCHASE');

    expect(edit?.changes).toEqual({ invoice_no: 'INV-5', supply_direction: 'PURCHASE' });
  });
});

describe('editOf', () => {
  it('sends nothing when nothing was changed, however the amounts are written', () => {
    expect(editOf(bill, valuesOf(bill), itemValuesOf(bill), false)).toBeNull();
    expect(editOf(bill, { ...valuesOf(bill), taxable_value: '1,000', cess: '' }, itemValuesOf(bill), false)).toBeNull();
  });

  it('sends only the details that changed, trimmed', () => {
    const edit = editOf(bill, { ...valuesOf(bill), invoice_no: ' INV-2 ', igst: '90', cgst: '0.00' }, itemValuesOf(bill), false);

    expect(edit).toEqual({ changes: { invoice_no: 'INV-2', igst: '90' }, confirm_guess: false });
    expect(edit?.items).toBeUndefined();
  });

  it('sends a number the person mistyped, so the API can say what is wrong', () => {
    expect(editOf(bill, { ...valuesOf(bill), igst: 'abc' }, itemValuesOf(bill), false)?.changes).toEqual({ igst: 'abc' });
  });

  it('can clear the details of the original invoice', () => {
    const note = billOut({ original_invoice_no: 'INV-0' });

    expect(editOf(note, { ...valuesOf(note), original_invoice_no: '' }, [], false)?.changes).toEqual({ original_invoice_no: '' });
  });

  it('sends the whole list of items when one changed, with blanks as the API defaults', () => {
    const typed = [{ ...itemValuesOf(bill)[0], quantity: '12' }, { ...blank(), item_description: ' Wheat ', taxable_value: '200' }, blank()];

    const edit = editOf(bill, valuesOf(bill), typed, false);

    expect(edit?.changes).toEqual({});
    expect(edit?.items).toEqual([
      { item_description: 'Rice', hsn_sac: '1006', quantity: '12', unit: 'KG', rate: '50', taxable_value: '500.00', tax_rate: '5' },
      { item_description: 'Wheat', hsn_sac: '', quantity: '0', unit: '', rate: '0', taxable_value: '200', tax_rate: '0' },
    ]);
  });

  it('sends the confirmation of the guessed rates alone', () => {
    expect(editOf(bill, valuesOf(bill), itemValuesOf(bill), true)).toEqual({ changes: {}, confirm_guess: true });
  });
});

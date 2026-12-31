import { heldBillOut } from '../core/testing';
import { fileKey, matchKind } from './exceptions-helpers';

describe('matchKind', () => {
  const held = heldBillOut({ buyer_gstin: '29AAACB1234C1Z5', seller_gstin: '27AAPFU0939F1ZV' });

  it('says which GSTIN on the bill is the client it could move to', () => {
    expect(matchKind(held, { client_code: 'C200', gstin: '29AAACB1234C1Z5' })).toBe('buyer');
    expect(matchKind(held, { client_code: 'C300', gstin: '27AAPFU0939F1ZV' })).toBe('seller');
    expect(matchKind(held, { client_code: 'C400', gstin: '33AABCT1234D1Z1' })).toBe('none');
  });

  it('never matches an empty GSTIN, even when the bill has none', () => {
    expect(matchKind(heldBillOut({ buyer_gstin: '', seller_gstin: '' }), { client_code: 'C500', gstin: '' })).toBe('none');
  });
});

describe('fileKey', () => {
  it('tells failed files apart by client and name', () => {
    const file = { client_code: 'C100', source_file: 'a.pdf', error: '', has_file: true };

    expect(fileKey(file)).not.toBe(fileKey({ ...file, client_code: 'C200' }));
    expect(fileKey(file)).not.toBe(fileKey({ ...file, source_file: 'b.pdf' }));
  });
});

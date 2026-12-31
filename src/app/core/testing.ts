import type { BillOut, HeldBillOut, JobOut, TokenOut, UserOut } from '../api/types';

export function heldBillOut(changes: Partial<HeldBillOut> = {}): HeldBillOut {
  return {
    client_code: 'C100',
    record_hash: 'h1',
    reason_codes: ['MISSING_INVOICE_NO'],
    reason_text: 'The invoice number is missing',
    supply_direction: 'PURCHASE',
    voucher_type: 'INV',
    invoice_no: '',
    invoice_date: '2026-11-05',
    counterparty_gstin: '27AAPFU0939F1ZV',
    counterparty_name: 'Vendor',
    seller_gstin: '27AAPFU0939F1ZV',
    buyer_gstin: '29AAACB1234C1Z5',
    seller_name: 'Vendor',
    buyer_name: 'Other Ltd',
    pos_state_code: '29',
    hsn_sac: '9983',
    taxable_value: 1000,
    cgst: 0,
    sgst: 0,
    igst: 180,
    cess: 0,
    grand_total: 1180,
    items: [],
    source_file: 'bill.png',
    suggested_target: 'C200',
    ...changes,
  };
}

export function billOut(changes: Partial<BillOut> = {}): BillOut {
  return {
    record_hash: 'h1',
    client_code: 'C100',
    client_gstin: '33AABCT1234D1Z1',
    period: '11-2026',
    approval_status: 'PENDING',
    queued_at: '',
    operator: '',
    decided_at: '',
    rejection_reason: '',
    supply_direction: 'PURCHASE',
    voucher_type: 'INV',
    invoice_no: 'INV-1',
    invoice_date: '2026-11-05',
    counterparty_gstin: '27AAPFU0939F1ZV',
    counterparty_name: 'Vendor',
    pos_state_code: '27',
    hsn_sac: '9983',
    taxable_value: 1000,
    cgst: 0,
    sgst: 0,
    igst: 180,
    cess: 0,
    grand_total: 1180,
    items: [],
    source_file: 'INV-1.pdf',
    review_notes: [],
    needs_confirmation: false,
    original_invoice_no: '',
    original_invoice_date: '',
    against_b2cl: '',
    zero_tax_kind: '',
    ...changes,
  };
}

export function jobOut(changes: Partial<JobOut> = {}): JobOut {
  return {
    id: 'j1',
    kind: 'process-bills',
    status: 'running',
    submitted_by: 'asha',
    submitted_at: '',
    started_at: '',
    finished_at: '',
    result: {},
    error: '',
    messages: [],
    ...changes,
  };
}

export function userOut(changes: Partial<UserOut> = {}): UserOut {
  return {
    username: 'asha',
    role: 'operator',
    active: true,
    practice: 'default',
    totp_enabled: false,
    mfa_setup_required: false,
    email: '',
    password_login: true,
    ...changes,
  };
}

export function tokenOut(accessToken = 'token-1', user: UserOut = userOut()): TokenOut {
  return { access_token: accessToken, expires_in: 900, token_type: 'bearer', user };
}

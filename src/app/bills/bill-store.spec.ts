import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API } from '../api/types';
import { billOut } from '../core/testing';
import { BillStore } from './bill-store';

describe('BillStore', () => {
  let ctrl: HttpTestingController;
  let store: InstanceType<typeof BillStore>;

  async function open(changes = {}): Promise<void> {
    store.load({ hash: 'h1', period: '11-2026' });
    TestBed.tick();
    ctrl.expectOne(`${API}/bills/h1?period=11-2026`).flush(billOut(changes));
    await vi.waitFor(() => {
      expect(store.bill()).not.toBeNull();
    });
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [BillStore, provideHttpClient(), provideHttpClientTesting()],
    });
    ctrl = TestBed.inject(HttpTestingController);
    store = TestBed.inject(BillStore);
  });

  afterEach(() => {
    ctrl.verify();
  });

  it('loads a bill of a period', async () => {
    await open({ invoice_no: 'INV-9' });

    expect(store.bill()?.invoice_no).toBe('INV-9');
    expect(store.loading()).toBe(false);
  });

  it('says why a bill cannot be loaded', () => {
    store.load({ hash: 'h1', period: null });
    TestBed.tick();
    ctrl
      .expectOne(`${API}/bills/h1`)
      .flush({ detail: 'There is no such bill in this period.' }, { status: 404, statusText: 'Not Found' });

    expect(store.error()).toBe('There is no such bill in this period.');
    expect(store.bill()).toBeNull();
  });

  it('approves a bill and keeps the decided bill', async () => {
    await open();

    const decided = store.decide('APPROVED', '');
    const request = ctrl.expectOne(`${API}/bills/h1/decision?period=11-2026`);
    expect(request.request.body).toEqual({ status: 'APPROVED', reason: '' });
    request.flush(billOut({ approval_status: 'APPROVED', operator: 'asha' }));

    expect((await decided)?.approval_status).toBe('APPROVED');
    expect(store.bill()?.approval_status).toBe('APPROVED');
    expect(store.busy()).toBe(false);
  });

  it('keeps what the API says can be fixed first apart from a failure', async () => {
    await open({ needs_confirmation: true });

    const refused = store.decide('APPROVED', '');
    ctrl.expectOne(`${API}/bills/h1/decision?period=11-2026`).flush(
      { detail: { code: 'guess_unconfirmed', message: 'A rate was guessed.' } },
      { status: 409, statusText: 'Conflict' },
    );

    expect(await refused).toBeNull();
    expect(store.problem()).toEqual({ code: 'guess_unconfirmed', message: 'A rate was guessed.' });
    expect(store.error()).toBeNull();
    expect(store.bill()?.approval_status).toBe('PENDING'); // nothing changed

    const failed = store.decide('REJECTED', 'wrong client');
    ctrl.expectOne(`${API}/bills/h1/decision?period=11-2026`).flush({ detail: 'Try later.' }, { status: 500, statusText: 'Error' });
    expect(await failed).toBeNull();
    expect(store.problem()).toBeNull(); // the earlier problem is cleared by the new attempt
    expect(store.error()).toBe('Try later.');
  });

  it('confirms the rates without changing anything else', async () => {
    await open({ needs_confirmation: true });

    const confirmed = store.confirmRates();
    const request = ctrl.expectOne(`${API}/bills/h1?period=11-2026`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ changes: {}, confirm_guess: true });
    request.flush(billOut({ record_hash: 'h2', needs_confirmation: false }));

    expect((await confirmed)?.record_hash).toBe('h2'); // a changed bill has a new hash
    expect(store.bill()?.needs_confirmation).toBe(false);
  });

  it('chooses the kind of a sale with no GST, and keeps the refusal that asks for it', async () => {
    await open({ supply_direction: 'SALES', voucher_type: 'INV', igst: 0 });

    const refused = store.decide('APPROVED', '');
    ctrl.expectOne(`${API}/bills/h1/decision?period=11-2026`).flush(
      { detail: { code: 'zero_tax_kind_needed', message: 'Choose the kind.' } },
      { status: 409, statusText: 'Conflict' },
    );
    expect(await refused).toBeNull();
    expect(store.problem()?.code).toBe('zero_tax_kind_needed');

    const chosen = store.setZeroTaxKind('EXEMPT');
    const request = ctrl.expectOne(`${API}/bills/h1?period=11-2026`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ changes: { zero_tax_kind: 'EXEMPT' }, confirm_guess: false });
    request.flush(billOut({ zero_tax_kind: 'EXEMPT' }));

    expect((await chosen)?.zero_tax_kind).toBe('EXEMPT');
    expect(store.problem()).toBeNull();
  });

  it('saves a correction and returns the bill with its new hash', async () => {
    await open();

    const saved = store.edit({ changes: { invoice_no: 'INV-2' }, confirm_guess: false });
    const request = ctrl.expectOne(`${API}/bills/h1?period=11-2026`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ changes: { invoice_no: 'INV-2' }, confirm_guess: false });
    request.flush(billOut({ record_hash: 'h2', invoice_no: 'INV-2' }));

    expect((await saved)?.record_hash).toBe('h2');
    expect(store.bill()?.invoice_no).toBe('INV-2');
  });

  it('keeps the bill and says why a correction was refused', async () => {
    await open();

    const refused = store.edit({ changes: { igst: '5' }, confirm_guess: false });
    ctrl
      .expectOne(`${API}/bills/h1?period=11-2026`)
      .flush({ detail: 'The total 1180.00 does not equal the taxable value plus taxes (1005.00).' }, { status: 422, statusText: 'Unprocessable' });

    expect(await refused).toBeNull();
    expect(store.error()).toBe('The total 1180.00 does not equal the taxable value plus taxes (1005.00).');
    expect(store.bill()?.igst).toBe(180);
  });

  it('finds another bill that is waiting, never the one being looked at', async () => {
    await open();

    const next = store.nextWaiting();
    const request = ctrl.expectOne(
      (candidate) => candidate.url === `${API}/bills` && candidate.params.get('approval_status') === 'PENDING',
    );
    expect(request.request.params.get('period')).toBe('11-2026');
    request.flush({ total: 2, items: [billOut({ record_hash: 'h1' }), billOut({ record_hash: 'h2' })] });

    expect(await next).toBe('h2');

    const none = store.nextWaiting();
    ctrl
      .expectOne((candidate) => candidate.url === `${API}/bills`)
      .flush({ total: 1, items: [billOut({ record_hash: 'h1' })] });
    expect(await none).toBeNull();
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API, type FailedFileOut } from '../api/types';
import { heldBillOut } from '../core/testing';
import { ExceptionCountsStore } from './exception-counts-store';
import { ExceptionsStore } from './exceptions-store';

describe('ExceptionsStore', () => {
  let ctrl: HttpTestingController;
  let store: InstanceType<typeof ExceptionsStore>;
  const refreshCounts = vi.fn<() => Promise<void>>();
  const failed: FailedFileOut = { client_code: 'C100', source_file: 'scan 7.pdf', error: 'Unreadable', has_file: true };

  const lists = () => ctrl.expectOne((request) => request.url === `${API}/exceptions/bills` && request.method === 'GET');
  const files = () => ctrl.expectOne((request) => request.url === `${API}/exceptions/files` && request.method === 'GET');

  /** The lists load when the store is made; answer them. */
  function loadLists(): void {
    TestBed.tick();
    lists().flush([heldBillOut()]);
    files().flush([failed]);
  }

  beforeEach(() => {
    refreshCounts.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ExceptionsStore,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ExceptionCountsStore, useValue: { refresh: refreshCounts } },
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ExceptionsStore);
  });

  afterEach(() => {
    ctrl.verify();
  });

  it('loads the held bills and the failed files of a period', () => {
    store.setPeriod('11-2026');
    TestBed.tick();

    const bills = lists();
    expect(bills.request.params.get('period')).toBe('11-2026');
    bills.flush([heldBillOut()]);
    const unreadable = files();
    expect(unreadable.request.params.get('period')).toBe('11-2026');
    unreadable.flush([failed]);

    expect(store.held()).toHaveLength(1);
    expect(store.files()[0].error).toBe('Unreadable');
    expect(store.loading()).toBe(false);
  });

  it('says why the lists cannot be loaded', () => {
    TestBed.tick();
    files().flush([]);
    lists().flush({ detail: 'Settings are missing.' }, { status: 500, statusText: 'Error' });

    expect(store.error()).toBe('Settings are missing.');
    expect(store.loading()).toBe(false);
  });

  it('moves a bill to another client, then loads the lists and the menu counts again', async () => {
    loadLists();

    const moved = store.move(heldBillOut(), 'C200');
    const request = ctrl.expectOne(`${API}/exceptions/bills/C100/h1/move`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ target_code: 'C200' });
    request.flush({ record_hash: 'h9', target_code: 'C200', released: false, reasons: ['The invoice number is missing'] });

    expect((await moved)?.released).toBe(false);
    expect(refreshCounts).toHaveBeenCalledTimes(1);
    TestBed.tick();
    lists().flush([]);
    files().flush([failed]);
    expect(store.held()).toHaveLength(0);
  });

  it('releases a corrected bill to review and returns its new hash', async () => {
    loadLists();

    const released = store.release(heldBillOut(), { changes: { invoice_no: 'INV-5', supply_direction: 'PURCHASE' }, confirm_guess: false });
    const request = ctrl.expectOne(`${API}/exceptions/bills/C100/h1/release`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ changes: { invoice_no: 'INV-5', supply_direction: 'PURCHASE' }, confirm_guess: false });
    request.flush({ record_hash: 'h2' });

    expect((await released)?.record_hash).toBe('h2');
    expect(refreshCounts).toHaveBeenCalledTimes(1);
    TestBed.tick();
    lists().flush([]);
    files().flush([failed]);
  });

  it('keeps the bill held and lists what is still wrong when the API will not release it', async () => {
    loadLists();

    const released = store.release(heldBillOut(), { changes: {}, confirm_guess: false });
    ctrl.expectOne(`${API}/exceptions/bills/C100/h1/release`).flush(
      { detail: { message: 'The bill still cannot be released', reasons: ['The invoice number is missing', 'The GSTIN is not valid'] } },
      { status: 422, statusText: 'Unprocessable' },
    );

    expect(await released).toBeUndefined();
    expect(store.error()).toBe('The bill still cannot be released');
    expect(store.reasons()).toEqual(['The invoice number is missing', 'The GSTIN is not valid']);
    expect(store.held()).toHaveLength(1);
    expect(refreshCounts).not.toHaveBeenCalled();

    const again = store.discard(heldBillOut(), 'Duplicate');
    expect(store.reasons()).toEqual([]); // the next attempt starts clean
    ctrl.expectOne(`${API}/exceptions/bills/C100/h1/discard`).flush(null, { status: 204, statusText: 'No Content' });
    await again;
    TestBed.tick();
    lists().flush([]);
    files().flush([failed]);
  });

  it('discards a held bill with its reason', async () => {
    loadLists();

    const discarded = store.discard(heldBillOut(), 'Not an invoice');
    const request = ctrl.expectOne(`${API}/exceptions/bills/C100/h1/discard`);
    expect(request.request.body).toEqual({ reason: 'Not an invoice' });
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(await discarded).toBe(true);
    expect(refreshCounts).toHaveBeenCalledTimes(1);
    TestBed.tick();
    lists().flush([]);
    files().flush([failed]);
  });

  it('keeps everything and says why when a change is refused', async () => {
    loadLists();

    const discarded = store.discard(heldBillOut(), 'Duplicate');
    ctrl
      .expectOne(`${API}/exceptions/bills/C100/h1/discard`)
      .flush({ detail: 'The held bill could not be found. It may already have been handled.' }, { status: 404, statusText: 'Not Found' });

    expect(await discarded).toBe(false);
    expect(store.error()).toBe('The held bill could not be found. It may already have been handled.');
    expect(store.held()).toHaveLength(1);
    expect(refreshCounts).not.toHaveBeenCalled();
    expect(store.busy()).toBe(false);
  });

  it('sets aside a failed file by its name, with the reason', async () => {
    loadLists();

    const discarded = store.discardFile(failed, 'A photo of a receipt');
    const request = ctrl.expectOne(`${API}/exceptions/files/C100/discard`);
    expect(request.request.body).toEqual({ source_file: 'scan 7.pdf', reason: 'A photo of a receipt' });
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(await discarded).toBe(true);
    TestBed.tick();
    lists().flush([heldBillOut()]);
    files().flush([]);
    expect(store.files()).toHaveLength(0);
  });

  it('loads the clients a bill can be moved to', async () => {
    loadLists();

    const loaded = store.loadTargets();
    ctrl.expectOne(`${API}/exceptions/targets`).flush([{ client_code: 'C200', gstin: '29AAACB1234C1Z5' }]);
    await loaded;

    expect(store.targets()).toEqual([{ client_code: 'C200', gstin: '29AAACB1234C1Z5' }]);
  });
});

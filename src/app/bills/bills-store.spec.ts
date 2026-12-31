import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API, type BillPage } from '../api/types';
import { billOut } from '../core/testing';
import { BillsStore } from './bills-store';

describe('BillsStore', () => {
  let ctrl: HttpTestingController;
  let store: InstanceType<typeof BillsStore>;

  const listRequest = () =>
    ctrl.expectOne((request) => request.url === `${API}/bills` && request.method === 'GET');
  const page = (total: number, count = 2): BillPage => ({
    total,
    items: Array.from({ length: count }, (_, index) => billOut({ record_hash: `h${index}` })),
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [BillsStore, provideHttpClient(), provideHttpClientTesting()],
    });
    ctrl = TestBed.inject(HttpTestingController);
    store = TestBed.inject(BillsStore);
    TestBed.tick(); // the store starts loading when its effects run
  });

  afterEach(() => {
    ctrl.verify();
  });

  it('starts with the bills waiting for review, and how many each client has', () => {
    const request = listRequest();
    expect(request.request.params.get('approval_status')).toBe('PENDING');
    expect(request.request.params.get('limit')).toBe('50');
    expect(request.request.params.get('offset')).toBe('0');
    expect(request.request.params.has('period')).toBe(false); // the API uses the starting period in Settings
    expect(request.request.params.has('client_code')).toBe(false);
    request.flush(page(2));
    ctrl
      .expectOne(`${API}/bills/summary`)
      .flush([{ client_code: 'C100', client_gstin: 'x', waiting: 2, approved: 0, rejected: 0 }]);

    expect(store.page()?.items).toHaveLength(2);
    expect(store.summary()[0].client_code).toBe('C100');
    expect(store.loading()).toBe(false);
  });

  it('pages through the list and knows where it is', () => {
    listRequest().flush(page(120, 50));
    ctrl.expectOne(`${API}/bills/summary`).flush([]);
    expect([store.from(), store.to(), store.total()]).toEqual([1, 50, 120]);
    expect([store.hasPrevious(), store.hasNext()]).toEqual([false, true]);

    store.nextPage();
    TestBed.tick();
    const second = listRequest();
    expect(second.request.params.get('offset')).toBe('50');
    second.flush(page(120, 50));

    expect([store.from(), store.to()]).toEqual([51, 100]);
    expect([store.hasPrevious(), store.hasNext()]).toEqual([true, true]);
  });

  it('loads the list and the counts again on request, keeping the filters', () => {
    listRequest().flush(page(2));
    ctrl.expectOne(`${API}/bills/summary`).flush([]);

    store.refresh();
    TestBed.tick();

    const again = listRequest();
    expect(again.request.params.get('approval_status')).toBe('PENDING');
    again.flush(page(2));
    ctrl.expectOne(`${API}/bills/summary`).flush([]);
  });

  it('goes back to the first page when the filter changes', () => {
    listRequest().flush(page(120, 50));
    ctrl.expectOne(`${API}/bills/summary`).flush([]);
    store.nextPage();
    TestBed.tick();
    listRequest().flush(page(120, 50));

    store.setStatus('ALL');
    TestBed.tick();
    const request = listRequest();

    expect(request.request.params.get('approval_status')).toBe('ALL');
    expect(request.request.params.get('offset')).toBe('0');
    request.flush(page(3));
  });

  it('asks for another period, forgetting the client that was chosen in the last one', () => {
    listRequest().flush(page(1));
    ctrl.expectOne(`${API}/bills/summary`).flush([]);
    store.setClient('C100');
    TestBed.tick();
    expect(listRequest().request.params.get('client_code')).toBe('C100');
    // the first flush above was consumed by expectOne; nothing is left open

    store.setPeriod('10-2026');
    TestBed.tick();
    const request = listRequest();
    expect(request.request.params.get('period')).toBe('10-2026');
    expect(request.request.params.has('client_code')).toBe(false);
    request.flush(page(0));
    expect(ctrl.expectOne(`${API}/bills/summary?period=10-2026`).request.method).toBe('GET');
  });

  it('shows the API reason when the list cannot be loaded', () => {
    listRequest().flush({ detail: 'The period is not valid.' }, { status: 422, statusText: 'Unprocessable' });
    ctrl.expectOne(`${API}/bills/summary`).flush([]);

    expect(store.error()).toBe('The period is not valid.');
    expect(store.loading()).toBe(false);
  });
});

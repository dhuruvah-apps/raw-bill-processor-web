import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTransloco, type TranslocoLoader } from '@jsverse/transloco';
import { of } from 'rxjs';

import { SourceViewer } from './source-viewer';

const URL = '/api/v1/exceptions/files/C100/source';

class EmptyTexts implements TranslocoLoader {
  getTranslation() {
    return of({});
  }
}

describe('SourceViewer', () => {
  let ctrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' }, loader: EmptyTexts }),
      ],
    });
    ctrl = TestBed.inject(HttpTestingController);
  });

  it('asks again only when the file or its query changes, not when a page passes a new but equal query object', () => {
    const fixture = TestBed.createComponent(SourceViewer);
    fixture.componentRef.setInput('url', URL);
    fixture.componentRef.setInput('params', { source_file: 'scan 7.pdf', period: '11-2026' });
    fixture.detectChanges();
    const first = ctrl.expectOne((candidate) => candidate.url === URL);
    expect(first.request.params.get('source_file')).toBe('scan 7.pdf');
    first.flush(new Blob(['%PDF'], { type: 'application/pdf' }));

    fixture.componentRef.setInput('params', { source_file: 'scan 7.pdf', period: '11-2026' });
    fixture.detectChanges();
    ctrl.expectNone(URL);

    fixture.componentRef.setInput('params', { source_file: 'scan 8.pdf', period: '11-2026' });
    fixture.detectChanges();
    const other = ctrl.expectOne((candidate) => candidate.url === URL);
    expect(other.request.params.get('source_file')).toBe('scan 8.pdf');
    other.flush(new Blob(['%PDF'], { type: 'application/pdf' }));
  });
});

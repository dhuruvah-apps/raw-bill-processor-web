import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { classify, isOwnBlob, type SourceKind } from './source-viewer-helpers';

/**
 * The file a bill was read from, shown beside its details. The file is fetched with the access token (a page cannot add a header
 * to an image or a frame) and shown from a temporary address that only this page can use. What it is shown as is decided here from
 * its content and an allow-list (PDF, a few picture types), and anything else is only offered as a download, because a `blob:` file
 * of an active type (HTML, SVG) would run with the origin of this app.
 */
@Component({
  selector: 'app-source-viewer',
  imports: [MatProgressBarModule, TranslocoDirective],
  template: `
    <div class="viewer" *transloco="let t">
      @if (file.isLoading()) {
        <mat-progress-bar mode="indeterminate" />
      }
      @if (file.error()) {
        <p class="message">{{ t('bill.sourceMissing') }}</p>
      }
      @switch (kind()) {
        @case ('image') {
          <img [src]="address()" [alt]="t('bill.sourceAlt')" referrerpolicy="no-referrer" />
        }
        @case ('pdf') {
          <iframe [src]="frameAddress()" [title]="t('bill.sourceAlt')" referrerpolicy="no-referrer"></iframe>
        }
        @case ('other') {
          <p class="message">
            <a [href]="address()" [download]="fileName()">{{ t('bill.download') }}</a>
            <span class="note">{{ t('bill.downloadNote') }}</span>
          </p>
        }
      }
    </div>
  `,
  styles: `
    .viewer {
      display: grid;
      height: 100%;
      min-height: 24rem;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 0.5rem;
      overflow: auto;
      background: var(--mat-sys-surface-container-low);
    }

    iframe {
      width: 100%;
      height: 100%;
      min-height: 36rem;
      border: 0;
    }

    img {
      max-width: 100%;
      height: auto;
      align-self: start;
    }

    .message {
      display: grid;
      gap: 0.25rem;
      align-content: start;
      padding: 1rem;
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }

    .note {
      font-size: 0.875rem;
    }
  `,
})
export class SourceViewer {
  /** The API address of the file, and the query it needs. */
  readonly url = input.required<string>();
  readonly params = input<Record<string, string | number>>({});
  readonly fileName = input('');

  private readonly sanitizer = inject(DomSanitizer);

  /** The same file and query is the same request, even when a caller passes a new object for the query every time. */
  private readonly request = computed(() => ({ url: this.url(), params: this.params() }), {
    equal: (a, b) => a.url === b.url && JSON.stringify(a.params) === JSON.stringify(b.params),
  });

  protected readonly file = httpResource.blob(this.request);

  /** What to show and where it is, once the file has been checked (see `classify`). */
  private readonly shown = signal<{ kind: SourceKind; address: string } | null>(null);

  protected readonly address = computed(() => this.shown()?.address ?? null);
  protected readonly kind = computed<SourceKind | 'none'>(() => this.shown()?.kind ?? 'none');

  /** The frame is the one place a resource URL is trusted, and only an address this page made itself reaches it. */
  protected readonly frameAddress = computed(() => {
    const address = this.address();
    return address !== null && isOwnBlob(address) ? this.sanitizer.bypassSecurityTrustResourceUrl(address) : null;
  });

  constructor() {
    effect((onCleanup) => {
      const blob = this.file.hasValue() ? this.file.value() : undefined;
      if (!blob) {
        this.shown.set(null);
        return;
      }
      let url: string | null = null;
      let gone = false;
      onCleanup(() => {
        gone = true;
        if (url !== null) {
          URL.revokeObjectURL(url);
        }
      });
      void classify(blob).then((safe) => {
        if (!gone) {
          url = URL.createObjectURL(safe.blob);
          this.shown.set({ kind: safe.kind, address: url });
        }
      });
    });
  }
}

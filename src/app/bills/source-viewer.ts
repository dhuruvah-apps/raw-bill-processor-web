import { httpResource } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { TranslocoDirective } from '@jsverse/transloco';

import { API } from '../api/types';

/**
 * The file a bill was read from, shown beside its details. The file is fetched with the access token (a page cannot add a header
 * to an image or a frame) and shown from a temporary address that only this page can use.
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
          <img [src]="address()" [alt]="t('bill.sourceAlt')" />
        }
        @case ('pdf') {
          <iframe [src]="frameAddress()" [title]="t('bill.sourceAlt')"></iframe>
        }
        @case ('other') {
          <p class="message">
            <a [href]="address()" [download]="fileName()">{{ t('bill.download') }}</a>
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
      padding: 1rem;
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
})
export class SourceViewer {
  readonly hash = input.required<string>();
  readonly period = input<string | null>(null);
  readonly fileName = input('');

  private readonly sanitizer = inject(DomSanitizer);

  protected readonly file = httpResource.blob(() => {
    const period = this.period();
    return {
      url: `${API}/bills/${encodeURIComponent(this.hash())}/source`,
      ...(period === null ? {} : { params: { period } }),
    };
  });

  protected readonly address = signal<string | null>(null);

  protected readonly kind = computed<'image' | 'pdf' | 'other' | 'none'>(() => {
    const blob = this.file.hasValue() ? this.file.value() : undefined;
    if (!blob) {
      return 'none';
    }
    return blob.type.startsWith('image/') ? 'image' : blob.type === 'application/pdf' ? 'pdf' : 'other';
  });

  protected readonly frameAddress = computed(() => {
    const address = this.address();
    return address === null ? null : this.sanitizer.bypassSecurityTrustResourceUrl(address);
  });

  constructor() {
    effect((onCleanup) => {
      const blob = this.file.hasValue() ? this.file.value() : undefined;
      if (!blob) {
        this.address.set(null);
        return;
      }
      const url = URL.createObjectURL(blob);
      this.address.set(url);
      onCleanup(() => {
        URL.revokeObjectURL(url);
      });
    });
  }
}

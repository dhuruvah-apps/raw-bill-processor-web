import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { toDataURL } from 'qrcode';
import { firstValueFrom } from 'rxjs';

import { API, type TotpEnabledOut, type TotpSetupOut } from '../api/types';
import { describe } from '../core/errors';
import { SessionStore } from '../core/session-store';

@Component({
  selector: 'app-mfa-setup-page',
  imports: [
    ReactiveFormsModule,
    TranslocoDirective,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
  ],
  templateUrl: './mfa-setup-page.html',
  styleUrl: './mfa-setup-page.scss',
})
export class MfaSetupPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = inject(SessionStore);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly user = this.session.user;
  readonly step = signal<'password' | 'scan' | 'codes'>('password');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly secret = signal('');
  readonly qr = signal('');
  readonly recoveryCodes = signal<readonly string[]>([]);
  readonly saved = signal(false);

  readonly passwordForm = this.fb.group({ password: ['', Validators.required] });
  readonly codeForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\s*\d{6}\s*$/)]],
  });

  async start(): Promise<void> {
    if (this.passwordForm.invalid || this.busy()) {
      return;
    }
    await this.attempt(async () => {
      const setup = await firstValueFrom(
        this.http.post<TotpSetupOut>(`${API}/auth/totp/setup`, {
          current_password: this.passwordForm.getRawValue().password,
        }),
      );
      this.secret.set(setup.secret);
      this.qr.set(await toDataURL(setup.otpauth_uri, { width: 224, margin: 1 }));
      this.passwordForm.reset();
      this.step.set('scan');
    });
  }

  async confirm(): Promise<void> {
    if (this.codeForm.invalid || this.busy()) {
      return;
    }
    await this.attempt(async () => {
      const done = await firstValueFrom(
        this.http.post<TotpEnabledOut>(`${API}/auth/totp/enable`, {
          code: this.codeForm.getRawValue().code.trim(),
        }),
      );
      this.recoveryCodes.set(done.recovery_codes);
      this.secret.set('');
      this.qr.set('');
      this.step.set('codes');
    });
  }

  async copyCodes(): Promise<void> {
    await navigator.clipboard.writeText(this.recoveryCodes().join('\n'));
  }

  downloadCodes(): void {
    const file = new Blob([`${this.recoveryCodes().join('\n')}\n`], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'raw-bill-processor-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async finish(): Promise<void> {
    await this.session.reloadUser();
    await this.router.navigateByUrl('/');
  }

  async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/login');
  }

  private async attempt(work: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
    } catch (error) {
      this.error.set(describe(error));
    } finally {
      this.busy.set(false);
    }
  }
}

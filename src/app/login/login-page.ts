import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { catchError, of } from 'rxjs';

import { API, type OidcStatusOut } from '../api/types';
import { describe } from '../core/errors';
import { SessionStore } from '../core/session-store';

const OIDC_ERRORS = ['denied', 'invalid', 'expired', 'failed', 'not_registered', 'inactive', 'provider_unreachable'];
const NO_OIDC: OidcStatusOut = { enabled: false };

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, TranslocoDirective, MatButtonModule, MatCardModule, MatFormFieldModule, MatInputModule, MatProgressBarModule],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly fb = inject(NonNullableFormBuilder);
  private mfaToken = '';

  readonly returnUrl = input<string | undefined>(undefined);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  /** The reason the provider sign-in failed, as the API sent it back in `?oidc_error=`. */
  readonly oidcError = computed(() => this.query().get('oidc_error') ?? undefined);

  readonly step = signal<'password' | 'code'>('password');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly oidc = toSignal(
    this.http.get<OidcStatusOut>(`${API}/auth/oidc/status`).pipe(catchError(() => of(NO_OIDC))),
    { initialValue: NO_OIDC },
  );

  readonly passwordForm = this.fb.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  readonly codeForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(40)]],
  });

  /** The reason the provider sign-in failed, as one of the known codes (anything else is shown as a general failure). */
  readonly providerError = () => {
    const code = this.oidcError();
    return code === undefined ? null : OIDC_ERRORS.includes(code) ? code : 'failed';
  };

  async submitPassword(): Promise<void> {
    if (this.passwordForm.invalid || this.busy()) {
      return;
    }
    await this.attempt(async () => {
      const { username, password } = this.passwordForm.getRawValue();
      const result = await this.session.signIn(username.trim(), password);
      if (result.kind === 'second-factor') {
        this.mfaToken = result.mfaToken;
        this.step.set('code');
        return;
      }
      await this.finish();
    });
  }

  async submitCode(): Promise<void> {
    if (this.codeForm.invalid || this.busy()) {
      return;
    }
    await this.attempt(async () => {
      await this.session.completeSecondFactor(this.mfaToken, this.codeForm.getRawValue().code.trim());
      await this.finish();
    });
  }

  back(): void {
    this.mfaToken = '';
    this.codeForm.reset();
    this.passwordForm.controls.password.reset();
    this.error.set(null);
    this.step.set('password');
  }

  /** The provider sign-in starts at an address of the API, the only place this page may send the browser to. */
  signInThroughProvider(): void {
    const address = this.oidc().login_url;
    if (address?.startsWith(`${API}/`)) {
      window.location.assign(address);
    }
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

  private async finish(): Promise<void> {
    await this.router.navigateByUrl(this.session.user()?.mfa_setup_required ? '/mfa-setup' : this.safeReturnUrl());
  }

  /** Only a path of this app: a link made by someone else must not send a signed-in person to another site. */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url !== undefined && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login') ? url : '/';
  }
}

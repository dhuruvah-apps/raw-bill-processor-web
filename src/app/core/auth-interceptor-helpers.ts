import type { HttpErrorResponse } from '@angular/common/http';

import { API } from '../api/types';
import { codeOf } from './errors';

/** The calls that are made before there is a token, or that make one: they carry no bearer and are never retried. */
const OPEN = [`${API}/auth/login`, `${API}/auth/refresh`, `${API}/auth/logout`, `${API}/auth/oidc/status`];

export function isOpen(url: string): boolean {
  return OPEN.some((open) => url === open || url.startsWith(`${open}/`) || url.startsWith(`${open}?`));
}

export function needsTwoFactorSetup(error: HttpErrorResponse): boolean {
  return error.status === 403 && codeOf(error) === 'mfa_setup_required';
}

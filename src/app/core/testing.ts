import type { TokenOut, UserOut } from '../api/types';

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

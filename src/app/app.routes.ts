import type { Routes } from '@angular/router';

import { authGuard, guestGuard, signedInGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./login/login-page').then((m) => m.LoginPage) },
  { path: 'mfa-setup', canActivate: [signedInGuard], loadComponent: () => import('./mfa-setup/mfa-setup-page').then((m) => m.MfaSetupPage) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./overview/overview-page').then((m) => m.OverviewPage) },
      { path: 'bills', loadComponent: () => import('./bills/bills-page').then((m) => m.BillsPage) },
      { path: 'bills/:hash', loadComponent: () => import('./bills/bill-page').then((m) => m.BillPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];

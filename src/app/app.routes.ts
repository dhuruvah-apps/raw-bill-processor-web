import type { Routes } from '@angular/router';

import { authGuard, guestGuard, signedInGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: async () => (await import('./login/login-page')).LoginPage },
  { path: 'mfa-setup', canActivate: [signedInGuard], loadComponent: async () => (await import('./mfa-setup/mfa-setup-page')).MfaSetupPage },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: async () => (await import('./shell/shell')).Shell,
    children: [
      { path: '', pathMatch: 'full', loadComponent: async () => (await import('./overview/overview-page')).OverviewPage },
      { path: 'bills', loadComponent: async () => (await import('./bills/bills-page')).BillsPage },
      { path: 'bills/:hash', loadComponent: async () => (await import('./bills/bill-page')).BillPage },
      { path: 'exceptions', loadComponent: async () => (await import('./exceptions/exceptions-page')).ExceptionsPage },
      {
        path: 'exceptions/bills/:clientCode/:hash',
        loadComponent: async () => (await import('./exceptions/held-bill-page')).HeldBillPage,
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

import { Routes } from '@angular/router';
import { redirectIfSignedIn } from './state/auth.guard';

export const routes: Routes = [
  {
    // Where the server returns the browser after Google. Before `auth`, and
    // unguarded: it must run even for someone the guard would send away, since
    // finishing the sign-in is what decides where they go.
    path: 'auth/callback',
    loadComponent: () =>
      import('./features/auth/auth-callback/auth-callback').then((m) => m.AuthCallback),
    title: 'Google sign-in · Beat It',
  },
  {
    path: 'auth',
    canActivate: [redirectIfSignedIn],
    loadComponent: () => import('./features/auth/auth-page/auth-page').then((m) => m.AuthPage),
    title: 'Sign in · Beat It',
  },
  {
    path: 'beats',
    loadComponent: () => import('./features/beats/beats-page/beats-page').then((m) => m.BeatsPage),
    title: 'Your beats · Beat It',
  },
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/sequencer/sequencer-page/sequencer-page').then((m) => m.SequencerPage),
    title: 'Beat It',
  },
  { path: '**', redirectTo: '' },
];

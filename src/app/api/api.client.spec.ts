import { describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiClient } from './api.client';
import { API_BASE_URL } from './api.config';

describe('ApiClient.startGoogleSignIn', () => {
  it('navigates the whole page to the server, on the same base as every other call', () => {
    // the server scopes the refresh cookie to the base the sign-in started on,
    // so a different base here would leave refresh() without its cookie
    const assign = vi.fn();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
        { provide: DOCUMENT, useValue: { location: { assign } } },
      ],
    });

    TestBed.inject(ApiClient).startGoogleSignIn();

    expect(assign).toHaveBeenCalledWith('/api/auth/google');
  });
});

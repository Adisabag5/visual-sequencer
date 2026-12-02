import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { authInterceptor } from './api/auth.interceptor';
import { AudioEngine } from './audio/audio-engine';
import { ToneAudioEngine } from './audio/tone-audio-engine';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    // The one place the Tone.js engine is chosen; everything else asks for the contract.
    { provide: AudioEngine, useClass: ToneAudioEngine },
  ],
};

import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    // Cambiamos el eventCoalescing por la configuración estándar compatible con Zone.js
    provideZoneChangeDetection({ eventCoalescing: false }), 
    provideRouter(routes),
    provideHttpClient()
  ]
};
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';

// Base config shared between browser and server
// Note: Router and HttpClient are provided separately in browser (main.ts) and server (app.config.server.ts)
// because they may need different configurations
export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true })
  ]
};

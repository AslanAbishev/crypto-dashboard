import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideServerRendering } from '@angular/platform-server';
import { provideClientHydration } from '@angular/platform-browser';
import { appConfig } from './app.config';
import { routes } from './app.routes';

const serverConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes), // Basic router for server (no browser-only features)
    provideHttpClient(), // HTTP client for server (uses Node.js fetch by default)
    provideServerRendering(),
    provideClientHydration() // Required for SSR hydration (server-side only, no browser features)
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);

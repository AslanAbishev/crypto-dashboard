import { bootstrapApplication } from '@angular/platform-browser';
import type { BootstrapContext } from '@angular/platform-browser';
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { App } from './app/app';
import { config } from './app/app.config.server';

const bootstrap = (context?: BootstrapContext) => {
  // Merge any providers from the SSR engine context with our server config
  const ctxProviders = (context as any)?.providers ?? [];
  const contextConfig: ApplicationConfig = ctxProviders.length > 0 ? { providers: ctxProviders } : { providers: [] };
  const mergedConfig = mergeApplicationConfig(config, contextConfig);

  // The SSR engine provides a platformRef - use it to bootstrap on the server platform
  const platformRef = (context as any)?.platformRef;
  if (platformRef && typeof platformRef.bootstrapApplication === 'function') {
    return platformRef.bootstrapApplication(App, mergedConfig);
  }

  // This should not be reached in SSR, but kept as safety fallback
  return bootstrapApplication(App, mergedConfig);
};

export default bootstrap;

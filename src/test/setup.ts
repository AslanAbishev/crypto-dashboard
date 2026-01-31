import { beforeAll, afterAll, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import 'zone.js';
import 'zone.js/testing';
import { getTestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';

// Initialize Angular testing environment
try {
  getTestBed().initTestEnvironment(
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting()
  );
} catch (e) {
  // Already initialized
}

// Global test setup
beforeAll(() => {
  // Suppress console errors during tests (optional)
  // vi.spyOn(console, 'error').mockImplementation(() => {});
});

// Reset state after each test
afterEach(() => {
  // Reset TestBed for fresh state
  TestBed.resetTestingModule();

  // Clear all mocks
  vi.clearAllMocks();
});

// Clean up after all tests
afterAll(() => {
  vi.restoreAllMocks();
});

// Global test timeout
vi.setConfig({
  testTimeout: 10000
});

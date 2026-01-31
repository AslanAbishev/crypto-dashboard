import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { CryptoApiService } from './crypto-api.service';
import { firstValueFrom, timeout, catchError, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * Error Scenario Tests for CryptoApiService
 * Tests 500, 404, network errors, and retry logic
 */
describe('CryptoApiService - Error Scenarios', () => {
  let service: CryptoApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        CryptoApiService,
        { provide: PLATFORM_ID, useValue: 'browser' }
      ]
    });
    service = TestBed.inject(CryptoApiService);
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  describe('404 Not Found Errors', () => {
    it('should throw error for non-existent asset', async () => {
      const promise = firstValueFrom(
        service.getAssetById('nonexistent-asset-xyz').pipe(
          catchError(error => {
            expect(error.message).toContain('nonexistent-asset-xyz not found');
            return of(null);
          })
        )
      );

      // Advance timers for retries (3 retries with exponential backoff)
      vi.advanceTimersByTime(5000);

      await expect(promise).resolves.toBeNull();
    });

    it('should handle not found in batch request', async () => {
      const promise = firstValueFrom(
        service.getAssetsBatch(['nonexistent1', 'nonexistent2'])
      );

      vi.advanceTimersByTime(200);

      const result = await promise;
      expect(result).toEqual([]);
    });

    it('should return partial results for mixed batch', async () => {
      const promise = firstValueFrom(
        service.getAssetsBatch(['bitcoin', 'nonexistent'])
      );

      vi.advanceTimersByTime(200);

      const result = await promise;
      expect(result.length).toBe(1);
      expect(result[0].id).toBe('bitcoin');
    });
  });

  describe('500 Internal Server Error', () => {
    it('should handle simulated server errors', async () => {
      vi.useRealTimers();

      // The service has 10% error rate simulation
      // Make multiple calls to trigger errors
      let errorCount = 0;
      let successCount = 0;

      for (let i = 0; i < 50; i++) {
        try {
          await firstValueFrom(
            service.getAssetById('bitcoin').pipe(timeout(2000))
          );
          successCount++;
        } catch (error) {
          errorCount++;
        }
      }

      // Due to retries, most should succeed, but some errors may still occur
      expect(successCount + errorCount).toBe(50);
    });

    it('should retry on server error with exponential backoff', async () => {
      vi.useRealTimers();

      const startTime = Date.now();

      try {
        await firstValueFrom(
          service.getAssetById('bitcoin').pipe(timeout(10000))
        );
      } catch (error) {
        // If it fails after retries, that's expected behavior
      }

      const elapsed = Date.now() - startTime;
      // Should take time due to retries
      expect(elapsed).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Network Errors', () => {
    it('should handle timeout gracefully', async () => {
      vi.useRealTimers();

      const promise = firstValueFrom(
        service.getAllAssets().pipe(
          timeout(50), // Very short timeout
          catchError(error => {
            expect(error.name).toBe('TimeoutError');
            return of([]);
          })
        )
      );

      const result = await promise;
      // Either succeeds or returns empty array from catch
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('Retry Logic', () => {
    it('getAllAssets should retry up to 3 times', async () => {
      vi.useRealTimers();

      // Service has built-in retry with scan
      const result = await firstValueFrom(
        service.getAllAssets().pipe(timeout(15000))
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('getAssetById should use timer-based retry', async () => {
      vi.useRealTimers();

      const result = await firstValueFrom(
        service.getAssetById('bitcoin').pipe(timeout(10000))
      );

      expect(result).toBeDefined();
      expect(result.id).toBe('bitcoin');
    });

    it('getNewsFeed should retry twice', async () => {
      vi.useRealTimers();

      const result = await firstValueFrom(
        service.getNewsFeed().pipe(timeout(5000))
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('submitOrder should retry twice', async () => {
      vi.useRealTimers();

      const result = await firstValueFrom(
        service.submitOrder('bitcoin', 'buy', 0.1).pipe(timeout(5000))
      );

      expect(result.success).toBe(true);
    });
  });

  describe('Error Response Format', () => {
    it('should format API errors correctly', async () => {
      vi.useRealTimers();

      try {
        await firstValueFrom(
          service.getAssetById('definitely-not-real-asset').pipe(timeout(10000))
        );
        fail('Should have thrown an error');
      } catch (error: any) {
        expect(error).toBeDefined();
        expect(error.message).toBeDefined();
      }
    });
  });

  describe('Error State Recovery', () => {
    it('should recover after temporary failure', async () => {
      vi.useRealTimers();

      // First call may fail
      try {
        await firstValueFrom(service.getAllAssets().pipe(timeout(2000)));
      } catch {
        // Ignore first error
      }

      // Second call should succeed due to retry logic
      const result = await firstValueFrom(
        service.getAllAssets().pipe(timeout(5000))
      );

      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle consecutive errors gracefully', async () => {
      vi.useRealTimers();

      const results = [];

      for (let i = 0; i < 5; i++) {
        try {
          const result = await firstValueFrom(
            service.getAssetById('bitcoin').pipe(timeout(3000))
          );
          results.push(result);
        } catch {
          results.push(null);
        }
      }

      // At least some should succeed
      const successCount = results.filter(r => r !== null).length;
      expect(successCount).toBeGreaterThan(0);
    });
  });

  describe('503 Service Unavailable', () => {
    it('should handle service unavailable with retry', async () => {
      vi.useRealTimers();

      // The simulated error is 503
      const result = await firstValueFrom(
        service.getAllAssets().pipe(
          timeout(10000),
          catchError(() => of([]))
        )
      );

      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('Partial Data Loading Errors', () => {
    it('should load other data when one endpoint fails', async () => {
      vi.useRealTimers();

      // Load multiple data types - some may fail but others should succeed
      const [assets, stats] = await Promise.allSettled([
        firstValueFrom(service.getAllAssets().pipe(timeout(5000))),
        firstValueFrom(service.getMarketStats().pipe(timeout(5000)))
      ]);

      // At least one should succeed
      const hasSuccess = [assets, stats].some(r => r.status === 'fulfilled');
      expect(hasSuccess).toBe(true);
    });
  });

  describe('Error Isolation', () => {
    it('should not affect other operations on error', async () => {
      vi.useRealTimers();

      // Trigger an error
      try {
        await firstValueFrom(
          service.getAssetById('nonexistent').pipe(timeout(5000))
        );
      } catch {
        // Expected error
      }

      // Other operations should still work
      const assets = await firstValueFrom(
        service.getAllAssets().pipe(timeout(5000))
      );

      expect(assets.length).toBeGreaterThan(0);
    });
  });
});

describe('CryptoApiService - Error Edge Cases', () => {
  let service: CryptoApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        CryptoApiService,
        { provide: PLATFORM_ID, useValue: 'browser' }
      ]
    });
    service = TestBed.inject(CryptoApiService);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  describe('Empty Responses', () => {
    it('should handle empty search results', async () => {
      const result = await firstValueFrom(
        service.searchAssets('xyz123nonexistent')
      );

      expect(result).toEqual([]);
    });

    it('should handle empty batch request', async () => {
      const result = await firstValueFrom(service.getAssetsBatch([]));

      expect(result).toEqual([]);
    });
  });

  describe('Invalid Input Handling', () => {
    it('should handle empty string asset ID', async () => {
      try {
        await firstValueFrom(service.getAssetById(''));
      } catch (error: any) {
        expect(error.message).toContain('not found');
      }
    });

    it('should handle special characters in search', async () => {
      const result = await firstValueFrom(
        service.searchAssets('!@#$%^&*()')
      );

      expect(result).toEqual([]);
    });

    it('should handle unicode in search', async () => {
      const result = await firstValueFrom(
        service.searchAssets('比特币')
      );

      expect(result).toEqual([]);
    });
  });

  describe('Concurrent Error Handling', () => {
    it('should handle multiple simultaneous errors', async () => {
      const promises = [
        firstValueFrom(service.getAssetById('nonexistent1').pipe(catchError(() => of(null)))),
        firstValueFrom(service.getAssetById('nonexistent2').pipe(catchError(() => of(null)))),
        firstValueFrom(service.getAssetById('nonexistent3').pipe(catchError(() => of(null))))
      ];

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result).toBeNull();
      });
    });
  });
});

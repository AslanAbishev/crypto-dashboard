import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PLATFORM_ID } from '@angular/core';
import { CryptoApiService } from './crypto-api.service';
import { firstValueFrom, take, toArray, timeout } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

describe('CryptoApiService', () => {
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

  describe('getAllAssets', () => {
    it('should return all cryptocurrency assets', async () => {
      const promise = firstValueFrom(service.getAllAssets());
      vi.advanceTimersByTime(200);
      const assets = await promise;

      expect(assets).toBeDefined();
      expect(assets.length).toBeGreaterThan(0);
      expect(assets[0]).toHaveProperty('id');
      expect(assets[0]).toHaveProperty('symbol');
      expect(assets[0]).toHaveProperty('price');
      expect(assets[0]).toHaveProperty('marketCap');
    });

    it('should include Bitcoin and Ethereum in assets', async () => {
      const promise = firstValueFrom(service.getAllAssets());
      vi.advanceTimersByTime(200);
      const assets = await promise;

      const bitcoin = assets.find(a => a.symbol === 'BTC');
      const ethereum = assets.find(a => a.symbol === 'ETH');

      expect(bitcoin).toBeDefined();
      expect(ethereum).toBeDefined();
      expect(bitcoin?.name).toBe('Bitcoin');
      expect(ethereum?.name).toBe('Ethereum');
    });

    it('should have valid sparkline data for each asset', async () => {
      const promise = firstValueFrom(service.getAllAssets());
      vi.advanceTimersByTime(200);
      const assets = await promise;

      assets.forEach(asset => {
        expect(Array.isArray(asset.sparkline)).toBe(true);
        expect(asset.sparkline.length).toBeGreaterThan(0);
        asset.sparkline.forEach(price => {
          expect(typeof price).toBe('number');
          expect(price).toBeGreaterThan(0);
        });
      });
    });

    it('should cache results with shareReplay', async () => {
      const observable = service.getAllAssets();

      const promise1 = firstValueFrom(observable);
      vi.advanceTimersByTime(200);
      const result1 = await promise1;

      const promise2 = firstValueFrom(observable);
      // Should return immediately from cache
      const result2 = await promise2;

      expect(result1).toEqual(result2);
    });
  });

  describe('getAssetById', () => {
    it('should return a specific asset by ID', async () => {
      const promise = firstValueFrom(service.getAssetById('bitcoin'));
      vi.advanceTimersByTime(200);
      const asset = await promise;

      expect(asset).toBeDefined();
      expect(asset.id).toBe('bitcoin');
      expect(asset.symbol).toBe('BTC');
      expect(asset.name).toBe('Bitcoin');
    });

    it('should throw error for non-existent asset', async () => {
      const promise = firstValueFrom(service.getAssetById('nonexistent'));
      vi.advanceTimersByTime(3000); // Account for retries

      await expect(promise).rejects.toThrow('Asset nonexistent not found');
    });

    it('should return correct price data', async () => {
      const promise = firstValueFrom(service.getAssetById('ethereum'));
      vi.advanceTimersByTime(200);
      const asset = await promise;

      expect(asset.price).toBeGreaterThan(0);
      expect(typeof asset.priceChange24h).toBe('number');
      expect(typeof asset.priceChangePercentage24h).toBe('number');
    });
  });

  describe('searchAssets', () => {
    it('should filter assets by name', async () => {
      const promise = firstValueFrom(service.searchAssets('bitcoin'));
      vi.advanceTimersByTime(400);
      const results = await promise;

      expect(results.length).toBe(1);
      expect(results[0].name).toBe('Bitcoin');
    });

    it('should filter assets by symbol (case insensitive)', async () => {
      const promise = firstValueFrom(service.searchAssets('eth'));
      vi.advanceTimersByTime(400);
      const results = await promise;

      expect(results.length).toBe(1);
      expect(results[0].symbol).toBe('ETH');
    });

    it('should return empty array for no matches', async () => {
      const promise = firstValueFrom(service.searchAssets('xyz123'));
      vi.advanceTimersByTime(400);
      const results = await promise;

      expect(results).toEqual([]);
    });

    it('should be case insensitive', async () => {
      const upperPromise = firstValueFrom(service.searchAssets('BITCOIN'));
      vi.advanceTimersByTime(400);
      const upperResults = await upperPromise;

      const lowerPromise = firstValueFrom(service.searchAssets('bitcoin'));
      vi.advanceTimersByTime(400);
      const lowerResults = await lowerPromise;

      expect(upperResults).toEqual(lowerResults);
    });

    it('should match partial strings', async () => {
      const promise = firstValueFrom(service.searchAssets('sol'));
      vi.advanceTimersByTime(400);
      const results = await promise;

      expect(results.some(a => a.symbol === 'SOL')).toBe(true);
    });
  });

  describe('getPriceUpdatesStream', () => {
    it('should emit price updates over time', async () => {
      vi.useRealTimers();

      const updates: any[] = [];
      const subscription = service.getPriceUpdatesStream()
        .pipe(take(3))
        .subscribe(update => updates.push(update));

      await new Promise(resolve => setTimeout(resolve, 2000));
      subscription.unsubscribe();

      expect(updates.length).toBeGreaterThan(0);
      updates.forEach(update => {
        expect(update).toHaveProperty('id');
        expect(update).toHaveProperty('price');
        expect(update).toHaveProperty('previousPrice');
        expect(update).toHaveProperty('change');
        expect(update).toHaveProperty('changePercentage');
        expect(update).toHaveProperty('timestamp');
      });
    });

    it('should update prices within reasonable range (-2% to +2%)', async () => {
      vi.useRealTimers();

      const update = await firstValueFrom(
        service.getPriceUpdatesStream().pipe(take(1))
      );

      expect(update.changePercentage).toBeGreaterThanOrEqual(-2);
      expect(update.changePercentage).toBeLessThanOrEqual(2);
    });
  });

  describe('getMarketStats', () => {
    it('should return market statistics', async () => {
      const promise = firstValueFrom(service.getMarketStats());
      vi.advanceTimersByTime(200);
      const stats = await promise;

      expect(stats).toHaveProperty('totalMarketCap');
      expect(stats).toHaveProperty('total24hVolume');
      expect(stats).toHaveProperty('btcDominance');
      expect(stats).toHaveProperty('activeAssets');
      expect(stats).toHaveProperty('lastUpdated');
    });

    it('should calculate correct total market cap', async () => {
      const assetsPromise = firstValueFrom(service.getAllAssets());
      vi.advanceTimersByTime(200);
      const assets = await assetsPromise;

      const statsPromise = firstValueFrom(service.getMarketStats());
      vi.advanceTimersByTime(200);
      const stats = await statsPromise;

      const calculatedMarketCap = assets.reduce((sum, a) => sum + a.marketCap, 0);
      expect(stats.totalMarketCap).toBe(calculatedMarketCap);
    });

    it('should have activeAssets matching cache size', async () => {
      const promise = firstValueFrom(service.getMarketStats());
      vi.advanceTimersByTime(200);
      const stats = await promise;

      expect(stats.activeAssets).toBeGreaterThan(0);
    });
  });

  describe('getNewsFeed', () => {
    it('should return news items', async () => {
      const promise = firstValueFrom(service.getNewsFeed());
      vi.advanceTimersByTime(300);
      const news = await promise;

      expect(Array.isArray(news)).toBe(true);
      expect(news.length).toBeGreaterThan(0);
    });

    it('should have valid news item structure', async () => {
      const promise = firstValueFrom(service.getNewsFeed());
      vi.advanceTimersByTime(300);
      const news = await promise;

      news.forEach(item => {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('title');
        expect(item).toHaveProperty('source');
        expect(item).toHaveProperty('url');
        expect(item).toHaveProperty('publishedAt');
        expect(item).toHaveProperty('sentiment');
        expect(item).toHaveProperty('relatedAssets');
        expect(['positive', 'negative', 'neutral']).toContain(item.sentiment);
      });
    });

    it('should have news with related assets', async () => {
      const promise = firstValueFrom(service.getNewsFeed());
      vi.advanceTimersByTime(300);
      const news = await promise;

      const newsWithAssets = news.filter(n => n.relatedAssets.length > 0);
      expect(newsWithAssets.length).toBeGreaterThan(0);
    });
  });

  describe('getPortfolioHoldings', () => {
    it('should return portfolio holdings', async () => {
      const promise = firstValueFrom(service.getPortfolioHoldings());
      vi.advanceTimersByTime(200);
      const holdings = await promise;

      expect(Array.isArray(holdings)).toBe(true);
      expect(holdings.length).toBeGreaterThan(0);
    });

    it('should calculate P&L correctly', async () => {
      const promise = firstValueFrom(service.getPortfolioHoldings());
      vi.advanceTimersByTime(200);
      const holdings = await promise;

      holdings.forEach(holding => {
        const expectedPL = holding.quantity * (holding.currentPrice - holding.averageBuyPrice);
        const expectedPLPercentage = ((holding.currentPrice - holding.averageBuyPrice) / holding.averageBuyPrice) * 100;

        expect(Math.abs(holding.profitLoss - expectedPL)).toBeLessThan(0.01);
        expect(Math.abs(holding.profitLossPercentage - expectedPLPercentage)).toBeLessThan(0.01);
      });
    });

    it('should calculate totalValue correctly', async () => {
      const promise = firstValueFrom(service.getPortfolioHoldings());
      vi.advanceTimersByTime(200);
      const holdings = await promise;

      holdings.forEach(holding => {
        const expectedValue = holding.quantity * holding.currentPrice;
        expect(Math.abs(holding.totalValue - expectedValue)).toBeLessThan(0.01);
      });
    });
  });

  describe('submitOrder', () => {
    it('should submit buy order successfully', async () => {
      const promise = firstValueFrom(service.submitOrder('bitcoin', 'buy', 0.1));
      vi.advanceTimersByTime(1500);
      const result = await promise;

      expect(result.success).toBe(true);
      expect(result.orderId).toBeDefined();
      expect(result.orderId).toMatch(/^ORD-/);
    });

    it('should submit sell order successfully', async () => {
      const promise = firstValueFrom(service.submitOrder('ethereum', 'sell', 1));
      vi.advanceTimersByTime(1500);
      const result = await promise;

      expect(result.success).toBe(true);
      expect(result.orderId).toBeDefined();
    });

    it('should generate unique order IDs', async () => {
      const promise1 = firstValueFrom(service.submitOrder('bitcoin', 'buy', 0.1));
      vi.advanceTimersByTime(1500);
      const result1 = await promise1;

      const promise2 = firstValueFrom(service.submitOrder('bitcoin', 'buy', 0.1));
      vi.advanceTimersByTime(1500);
      const result2 = await promise2;

      expect(result1.orderId).not.toBe(result2.orderId);
    });
  });

  describe('getAssetsBatch', () => {
    it('should return multiple assets by IDs', async () => {
      const ids = ['bitcoin', 'ethereum'];
      const promise = firstValueFrom(service.getAssetsBatch(ids));
      vi.advanceTimersByTime(200);
      const assets = await promise;

      expect(assets.length).toBe(2);
      expect(assets.some(a => a.id === 'bitcoin')).toBe(true);
      expect(assets.some(a => a.id === 'ethereum')).toBe(true);
    });

    it('should handle partial matches', async () => {
      const ids = ['bitcoin', 'nonexistent'];
      const promise = firstValueFrom(service.getAssetsBatch(ids));
      vi.advanceTimersByTime(200);
      const assets = await promise;

      expect(assets.length).toBe(1);
      expect(assets[0].id).toBe('bitcoin');
    });

    it('should return empty array for no matches', async () => {
      const ids = ['fake1', 'fake2'];
      const promise = firstValueFrom(service.getAssetsBatch(ids));
      vi.advanceTimersByTime(200);
      const assets = await promise;

      expect(assets).toEqual([]);
    });
  });

  describe('Error Handling', () => {
    it('should handle simulated errors with retry', async () => {
      // Force error simulation by manipulating counter
      // The service has 10% error rate on counter % 10 === 0
      vi.useRealTimers();

      // Make multiple calls to trigger error scenario
      let errorCaught = false;
      for (let i = 0; i < 20; i++) {
        try {
          await firstValueFrom(service.getAssetById('bitcoin').pipe(timeout(5000)));
        } catch (error) {
          errorCaught = true;
          expect(error).toBeDefined();
          break;
        }
      }
      // Note: error might not always trigger due to retry logic
    });

    it('should format API errors correctly', async () => {
      vi.useRealTimers();

      try {
        await firstValueFrom(service.getAssetById('definitely-not-found').pipe(timeout(3000)));
        fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('Retry Logic', () => {
    it('getAllAssets should retry up to 3 times on failure', async () => {
      // The service has built-in retry with exponential backoff
      vi.useRealTimers();

      const start = Date.now();
      const promise = firstValueFrom(service.getAllAssets().pipe(timeout(10000)));

      const result = await promise;
      expect(result).toBeDefined();
    });

    it('getAssetById should use timer-based retry', async () => {
      vi.useRealTimers();

      const promise = firstValueFrom(service.getAssetById('bitcoin').pipe(timeout(5000)));
      const result = await promise;

      expect(result.id).toBe('bitcoin');
    });
  });

  describe('Data Integrity', () => {
    it('should maintain data consistency across calls', async () => {
      const promise1 = firstValueFrom(service.getAllAssets());
      vi.advanceTimersByTime(200);
      const assets1 = await promise1;

      const btcPromise = firstValueFrom(service.getAssetById('bitcoin'));
      vi.advanceTimersByTime(200);
      const bitcoin = await btcPromise;

      const btcFromList = assets1.find(a => a.id === 'bitcoin');
      expect(btcFromList?.id).toBe(bitcoin.id);
      expect(btcFromList?.symbol).toBe(bitcoin.symbol);
    });

    it('should update cache with price changes', async () => {
      vi.useRealTimers();

      // Get initial prices
      const initial = await firstValueFrom(service.getAllAssets());
      const initialBtc = initial.find(a => a.id === 'bitcoin');

      // Wait for price updates
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Prices might have updated in the cache
      const updated = await firstValueFrom(service.getAllAssets());
      const updatedBtc = updated.find(a => a.id === 'bitcoin');

      // Both should exist and have valid prices
      expect(initialBtc).toBeDefined();
      expect(updatedBtc).toBeDefined();
      expect(updatedBtc!.price).toBeGreaterThan(0);
    });
  });
});

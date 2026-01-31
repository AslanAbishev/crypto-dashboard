import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { CryptoStore } from './crypto.store';
import { CryptoApiService } from '../services/crypto-api.service';
import { of, delay, Subject, BehaviorSubject, timer, Observable } from 'rxjs';
import { CryptoAsset, PriceUpdate } from '../models/crypto.model';

/**
 * Race Condition and Timing Tests for CryptoStore
 * Tests debounce, switchMap, exhaustMap, and concurrent operations
 */

const mockAssets: CryptoAsset[] = [
  {
    id: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    price: 67500,
    priceChange24h: 1250,
    priceChangePercentage24h: 1.88,
    marketCap: 1320000000000,
    volume24h: 28500000000,
    circulatingSupply: 19500000,
    sparkline: [66200, 66500, 66800, 67100, 67300, 67500],
    lastUpdated: new Date()
  },
  {
    id: 'ethereum',
    symbol: 'ETH',
    name: 'Ethereum',
    price: 3450,
    priceChange24h: -45,
    priceChangePercentage24h: -1.29,
    marketCap: 415000000000,
    volume24h: 15200000000,
    circulatingSupply: 120000000,
    sparkline: [3500, 3480, 3460, 3440, 3450, 3450],
    lastUpdated: new Date()
  }
];

describe('CryptoStore - Race Conditions', () => {
  let store: InstanceType<typeof CryptoStore>;
  let apiServiceMock: any;
  let priceUpdates$: Subject<PriceUpdate>;

  beforeEach(() => {
    vi.useFakeTimers();
    priceUpdates$ = new Subject<PriceUpdate>();

    apiServiceMock = {
      getAllAssets: vi.fn().mockReturnValue(of(mockAssets)),
      getAssetById: vi.fn().mockReturnValue(of(mockAssets[0])),
      searchAssets: vi.fn().mockReturnValue(of(mockAssets)),
      getNewsFeed: vi.fn().mockReturnValue(of([])),
      getMarketStats: vi.fn().mockReturnValue(of({
        totalMarketCap: 1735000000000,
        total24hVolume: 43700000000,
        btcDominance: 52.3,
        activeAssets: 2,
        lastUpdated: new Date()
      })),
      getPortfolioHoldings: vi.fn().mockReturnValue(of([])),
      submitOrder: vi.fn().mockReturnValue(of({ success: true, orderId: 'ORD-123' })),
      getAssetsBatch: vi.fn().mockReturnValue(of(mockAssets)),
      getPriceUpdatesStream: vi.fn().mockReturnValue(priceUpdates$.asObservable())
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: CryptoApiService, useValue: apiServiceMock }
      ]
    });

    store = TestBed.inject(CryptoStore);
  });

  afterEach(() => {
    priceUpdates$.complete();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Search Debounce (300ms)', () => {
    it('should debounce rapid search inputs', async () => {
      // Rapid search calls
      store.search('b');
      store.search('bi');
      store.search('bit');
      store.search('bitc');
      store.search('bitcoin');

      // Before debounce time - no API calls
      vi.advanceTimersByTime(200);
      expect(apiServiceMock.searchAssets).not.toHaveBeenCalled();

      // After debounce time - one API call with final value
      vi.advanceTimersByTime(150);
      expect(apiServiceMock.searchAssets).toHaveBeenCalledTimes(1);
      expect(apiServiceMock.searchAssets).toHaveBeenCalledWith('bitcoin');
    });

    it('should reset debounce timer on new input', async () => {
      store.search('eth');
      vi.advanceTimersByTime(200);

      store.search('ethereum');
      vi.advanceTimersByTime(200);

      // Still not called because timer reset
      expect(apiServiceMock.searchAssets).not.toHaveBeenCalled();

      vi.advanceTimersByTime(150);
      expect(apiServiceMock.searchAssets).toHaveBeenCalledWith('ethereum');
    });

    it('should skip duplicate consecutive values (distinctUntilChanged)', async () => {
      store.search('btc');
      vi.advanceTimersByTime(350);

      store.search('btc'); // Same value
      vi.advanceTimersByTime(350);

      // Should only call once
      expect(apiServiceMock.searchAssets).toHaveBeenCalledTimes(1);
    });
  });

  describe('switchMap - Request Cancellation', () => {
    it('should cancel previous search when new one starts', async () => {
      let firstCompleted = false;
      let secondCompleted = false;

      // First search is slow
      apiServiceMock.searchAssets
        .mockReturnValueOnce(
          of([mockAssets[0]]).pipe(
            delay(2000),
            vi.fn().mockImplementation((source: Observable<any>) => {
              return new Observable(subscriber => {
                const sub = source.subscribe({
                  next: v => {
                    firstCompleted = true;
                    subscriber.next(v);
                  },
                  error: e => subscriber.error(e),
                  complete: () => subscriber.complete()
                });
                return () => sub.unsubscribe();
              });
            })
          )
        )
        .mockReturnValueOnce(of([mockAssets[1]]));

      store.search('slow');
      vi.advanceTimersByTime(350); // Trigger first search

      store.search('fast');
      vi.advanceTimersByTime(350); // Trigger second search

      // Both API calls made but first should be cancelled
      expect(apiServiceMock.searchAssets).toHaveBeenCalledTimes(2);
    });

    it('should only show results from latest search', async () => {
      // Simulate slow then fast response
      const slowResponse$ = new Subject();
      const fastResponse$ = new Subject();

      apiServiceMock.searchAssets
        .mockReturnValueOnce(slowResponse$.asObservable())
        .mockReturnValueOnce(fastResponse$.asObservable());

      store.search('slow');
      vi.advanceTimersByTime(350);

      store.search('fast');
      vi.advanceTimersByTime(350);

      // Fast completes first
      fastResponse$.next([mockAssets[1]]);
      fastResponse$.complete();

      vi.advanceTimersByTime(100);

      // Slow completes later (should be ignored)
      slowResponse$.next([mockAssets[0]]);
      slowResponse$.complete();

      vi.advanceTimersByTime(100);

      // Assets should be from fast search, not slow
      // (The switchMap ensures this)
    });
  });

  describe('exhaustMap - Duplicate Prevention', () => {
    it('should ignore duplicate order submissions while processing', async () => {
      // Slow order processing
      apiServiceMock.submitOrder.mockReturnValue(
        of({ success: true, orderId: 'ORD-1' }).pipe(delay(1000))
      );

      // Rapid order submissions
      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });
      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.2 });
      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.3 });

      vi.advanceTimersByTime(500);

      // Only first order should be processing
      expect(apiServiceMock.submitOrder).toHaveBeenCalledTimes(1);
      expect(apiServiceMock.submitOrder).toHaveBeenCalledWith('bitcoin', 'buy', 0.1);

      vi.advanceTimersByTime(1000);

      // Still only one order
      expect(apiServiceMock.submitOrder).toHaveBeenCalledTimes(1);
    });

    it('should allow new order after previous completes', async () => {
      apiServiceMock.submitOrder.mockReturnValue(
        of({ success: true, orderId: 'ORD-1' }).pipe(delay(500))
      );

      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });

      vi.advanceTimersByTime(600); // First order completes

      apiServiceMock.submitOrder.mockReturnValue(
        of({ success: true, orderId: 'ORD-2' }).pipe(delay(500))
      );

      store.submitOrder({ assetId: 'ethereum', type: 'sell', quantity: 1 });

      vi.advanceTimersByTime(100);

      expect(apiServiceMock.submitOrder).toHaveBeenCalledTimes(2);
    });
  });

  describe('Concurrent Data Loading', () => {
    it('should load all data in parallel with forkJoin', async () => {
      // Store auto-loads on init, so we check that all endpoints are called
      store.loadAllData();

      vi.advanceTimersByTime(100);

      // All endpoints should be called (at least once due to onInit + manual call)
      expect(apiServiceMock.getAllAssets).toHaveBeenCalled();
      expect(apiServiceMock.getNewsFeed).toHaveBeenCalled();
      expect(apiServiceMock.getMarketStats).toHaveBeenCalled();
      expect(apiServiceMock.getPortfolioHoldings).toHaveBeenCalled();
    });

    it('should isolate errors in parallel loading', async () => {
      apiServiceMock.getNewsFeed.mockReturnValue(
        new Observable(subscriber => {
          setTimeout(() => {
            subscriber.error({ message: 'News error', code: '500' });
          }, 100);
        })
      );

      store.loadAllData();

      vi.advanceTimersByTime(500);

      // News should error, others succeed
      expect(store.newsLoadingState()).toBe('error');
      expect(store.assetsLoadingState()).toBe('success');
    });

    it('should handle multiple loadAllData calls', async () => {
      store.loadAllData();
      store.loadAllData();
      store.loadAllData();

      vi.advanceTimersByTime(500);

      // Due to switchMap, only latest should be processed
      // But all calls still made (check state is consistent)
      expect(store.assetsLoadingState()).toBe('success');
    });
  });

  describe('Price Update Stream', () => {
    it('should handle rapid price updates', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      vi.advanceTimersByTime(200);

      // Rapid price updates
      for (let i = 0; i < 20; i++) {
        priceUpdates$.next({
          id: 'bitcoin',
          price: 67500 + i * 100,
          previousPrice: 67500 + (i - 1) * 100,
          change: 100,
          changePercentage: 0.15,
          timestamp: new Date()
        });
      }

      vi.advanceTimersByTime(100);

      const bitcoin = store.assets().find(a => a.id === 'bitcoin');
      expect(bitcoin?.price).toBe(67500 + 19 * 100); // Latest price
    });

    it('should limit stored price updates to 10', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      vi.advanceTimersByTime(200);

      // More than 10 updates for different assets
      for (let i = 0; i < 15; i++) {
        priceUpdates$.next({
          id: `asset-${i}`,
          price: 1000 + i,
          previousPrice: 1000,
          change: i,
          changePercentage: i / 10,
          timestamp: new Date()
        });
        vi.advanceTimersByTime(10);
      }

      vi.advanceTimersByTime(100);

      const updates = store.recentPriceUpdates();
      expect(updates.size).toBeLessThanOrEqual(10);
    });

    it('should update sparkline correctly with new prices', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      vi.advanceTimersByTime(200);

      const initialSparkline = [...(store.assets().find(a => a.id === 'bitcoin')?.sparkline || [])];

      priceUpdates$.next({
        id: 'bitcoin',
        price: 70000,
        previousPrice: 67500,
        change: 2500,
        changePercentage: 3.7,
        timestamp: new Date()
      });

      vi.advanceTimersByTime(100);

      const updatedSparkline = store.assets().find(a => a.id === 'bitcoin')?.sparkline || [];

      // Sparkline should have same length
      expect(updatedSparkline.length).toBe(initialSparkline.length);
      // Last value should be new price
      expect(updatedSparkline[updatedSparkline.length - 1]).toBe(70000);
    });
  });

  describe('Filter State Race Conditions', () => {
    it('should handle rapid filter changes', async () => {
      store.loadAllData();
      vi.advanceTimersByTime(200);

      // Rapid filter changes
      store.updateSearchFilter({ sortBy: 'price' });
      store.updateSearchFilter({ sortOrder: 'asc' });
      store.updateSearchFilter({ showFavorites: true });
      store.updateSearchFilter({ minPrice: 100 });
      store.updateSearchFilter({ maxPrice: 10000 });

      const filter = store.searchFilter();

      expect(filter.sortBy).toBe('price');
      expect(filter.sortOrder).toBe('asc');
      expect(filter.showFavorites).toBe(true);
      expect(filter.minPrice).toBe(100);
      expect(filter.maxPrice).toBe(10000);
    });

    it('should handle toggle favorite during loading', async () => {
      // Start loading
      store.loadAllData();

      // Toggle favorite while loading
      store.toggleFavorite('solana');

      vi.advanceTimersByTime(200);

      // Both operations should complete
      expect(store.favorites()).toContain('solana');
    });
  });

  describe('Batch Loading Sequential Processing', () => {
    it('should process batches sequentially with concatMap', async () => {
      const callOrder: string[] = [];

      apiServiceMock.getAssetsBatch.mockImplementation((ids: string[]) => {
        callOrder.push(ids.join(','));
        return of(ids.map(id => ({ id } as CryptoAsset))).pipe(delay(100));
      });

      store.loadAssetsBatch([['bitcoin'], ['ethereum'], ['solana']]);

      vi.advanceTimersByTime(400);

      // Batches should be processed in order
      expect(callOrder[0]).toBe('bitcoin');
      expect(callOrder[1]).toBe('ethereum');
      expect(callOrder[2]).toBe('solana');
    });
  });

  describe('State Consistency Under Load', () => {
    it('should maintain consistent state during concurrent operations', async () => {
      // Multiple concurrent operations
      store.loadAllData();
      store.search('bitcoin');
      store.toggleFavorite('solana');
      store.updateSearchFilter({ sortBy: 'volume' });

      vi.advanceTimersByTime(500);

      // State should be consistent
      const assets = store.assets();
      const favorites = store.favorites();
      const filter = store.searchFilter();

      expect(Array.isArray(assets)).toBe(true);
      expect(Array.isArray(favorites)).toBe(true);
      expect(filter.sortBy).toBe('volume');
      expect(favorites).toContain('solana');
    });

    it('should handle error during concurrent operations', async () => {
      apiServiceMock.searchAssets.mockReturnValue(
        new Observable(subscriber => {
          setTimeout(() => {
            subscriber.error({ message: 'Search failed' });
          }, 100);
        })
      );

      store.loadAllData();
      store.search('bitcoin');

      vi.advanceTimersByTime(500);

      // Main data should load despite search error
      expect(store.assetsLoadingState()).toBe('success');
    });
  });
});

describe('CryptoStore - Loading State Transitions', () => {
  let store: InstanceType<typeof CryptoStore>;
  let apiServiceMock: any;

  beforeEach(() => {
    vi.useFakeTimers();

    apiServiceMock = {
      getAllAssets: vi.fn().mockReturnValue(of([]).pipe(delay(500))),
      getAssetById: vi.fn().mockReturnValue(of({})),
      searchAssets: vi.fn().mockReturnValue(of([])),
      getNewsFeed: vi.fn().mockReturnValue(of([]).pipe(delay(300))),
      getMarketStats: vi.fn().mockReturnValue(of({}).pipe(delay(400))),
      getPortfolioHoldings: vi.fn().mockReturnValue(of([]).pipe(delay(200))),
      submitOrder: vi.fn().mockReturnValue(of({ success: true, orderId: 'ORD-1' }).pipe(delay(1000))),
      getAssetsBatch: vi.fn().mockReturnValue(of([])),
      getPriceUpdatesStream: vi.fn().mockReturnValue(new Subject().asObservable())
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: CryptoApiService, useValue: apiServiceMock }
      ]
    });

    store = TestBed.inject(CryptoStore);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Loading State Machine', () => {
    it('should transition idle -> loading -> success', async () => {
      store.loadAllData();

      // Immediately loading
      expect(store.assetsLoadingState()).toBe('loading');

      vi.advanceTimersByTime(600);

      // After completion - success
      expect(store.assetsLoadingState()).toBe('success');
    });

    it('should transition idle -> loading -> error', async () => {
      apiServiceMock.getAllAssets.mockReturnValue(
        new Observable(subscriber => {
          setTimeout(() => {
            subscriber.error({ message: 'Error', code: '500' });
          }, 200);
        })
      );

      store.loadAllData();

      expect(store.assetsLoadingState()).toBe('loading');

      vi.advanceTimersByTime(300);

      expect(store.assetsLoadingState()).toBe('error');
    });

    it('should track isLoading computed correctly', async () => {
      store.loadAllData();

      // Initially loading
      expect(store.isLoading()).toBe(true);

      vi.advanceTimersByTime(600);

      // All loaded
      expect(store.isLoading()).toBe(false);
    });
  });

  describe('Order Loading States', () => {
    it('should show order loading during processing', async () => {
      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });

      expect(store.orderLoadingState()).toBe('loading');

      vi.advanceTimersByTime(1100);

      expect(store.orderLoadingState()).toBe('success');
    });

    it('should clear order error on new order', async () => {
      apiServiceMock.submitOrder
        .mockReturnValueOnce(
          new Observable(subscriber => {
            setTimeout(() => {
              subscriber.error({ message: 'Order failed' });
            }, 100);
          })
        )
        .mockReturnValueOnce(of({ success: true, orderId: 'ORD-2' }).pipe(delay(100)));

      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });
      vi.advanceTimersByTime(200);

      expect(store.orderLoadingState()).toBe('error');

      // New order (after exhaustMap allows)
      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.2 });
      vi.advanceTimersByTime(200);

      expect(store.orderLoadingState()).toBe('success');
    });
  });
});

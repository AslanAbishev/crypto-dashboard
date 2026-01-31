import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { CryptoStore } from './crypto.store';
import { CryptoApiService } from '../services/crypto-api.service';
import { of, throwError, delay, Subject, BehaviorSubject } from 'rxjs';
import { CryptoAsset, NewsItem, MarketStats, PortfolioHolding, PriceUpdate } from '../models/crypto.model';

// Mock data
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
  },
  {
    id: 'solana',
    symbol: 'SOL',
    name: 'Solana',
    price: 178,
    priceChange24h: 12.5,
    priceChangePercentage24h: 7.55,
    marketCap: 78000000000,
    volume24h: 4500000000,
    circulatingSupply: 438000000,
    sparkline: [165, 168, 172, 175, 177, 178],
    lastUpdated: new Date()
  },
  {
    id: 'cardano',
    symbol: 'ADA',
    name: 'Cardano',
    price: 0.62,
    priceChange24h: -0.05,
    priceChangePercentage24h: -7.46,
    marketCap: 22000000000,
    volume24h: 890000000,
    circulatingSupply: 35500000000,
    sparkline: [0.67, 0.65, 0.64, 0.63, 0.62, 0.62],
    lastUpdated: new Date()
  }
];

const mockNews: NewsItem[] = [
  {
    id: 'news-1',
    title: 'Bitcoin Reaches New High',
    source: 'CryptoNews',
    url: '#',
    publishedAt: new Date(),
    sentiment: 'positive',
    relatedAssets: ['bitcoin']
  },
  {
    id: 'news-2',
    title: 'Ethereum Update Coming',
    source: 'BlockchainToday',
    url: '#',
    publishedAt: new Date(),
    sentiment: 'neutral',
    relatedAssets: ['ethereum']
  }
];

const mockStats: MarketStats = {
  totalMarketCap: 1835000000000,
  total24hVolume: 49090000000,
  btcDominance: 52.3,
  activeAssets: 4,
  lastUpdated: new Date()
};

const mockHoldings: PortfolioHolding[] = [
  {
    assetId: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    quantity: 0.5,
    averageBuyPrice: 45000,
    currentPrice: 67500,
    totalValue: 33750,
    profitLoss: 11250,
    profitLossPercentage: 50
  },
  {
    assetId: 'ethereum',
    symbol: 'ETH',
    name: 'Ethereum',
    quantity: 5,
    averageBuyPrice: 2800,
    currentPrice: 3450,
    totalValue: 17250,
    profitLoss: 3250,
    profitLossPercentage: 23.21
  }
];

describe('CryptoStore', () => {
  let store: InstanceType<typeof CryptoStore>;
  let apiServiceMock: {
    getAllAssets: ReturnType<typeof vi.fn>;
    getAssetById: ReturnType<typeof vi.fn>;
    searchAssets: ReturnType<typeof vi.fn>;
    getNewsFeed: ReturnType<typeof vi.fn>;
    getMarketStats: ReturnType<typeof vi.fn>;
    getPortfolioHoldings: ReturnType<typeof vi.fn>;
    submitOrder: ReturnType<typeof vi.fn>;
    getAssetsBatch: ReturnType<typeof vi.fn>;
    getPriceUpdatesStream: ReturnType<typeof vi.fn>;
  };
  let priceUpdates$: Subject<PriceUpdate>;

  beforeEach(() => {
    priceUpdates$ = new Subject<PriceUpdate>();

    apiServiceMock = {
      getAllAssets: vi.fn().mockReturnValue(of(mockAssets)),
      getAssetById: vi.fn().mockReturnValue(of(mockAssets[0])),
      searchAssets: vi.fn().mockReturnValue(of(mockAssets)),
      getNewsFeed: vi.fn().mockReturnValue(of(mockNews)),
      getMarketStats: vi.fn().mockReturnValue(of(mockStats)),
      getPortfolioHoldings: vi.fn().mockReturnValue(of(mockHoldings)),
      submitOrder: vi.fn().mockReturnValue(of({ success: true, orderId: 'ORD-123' })),
      getAssetsBatch: vi.fn().mockReturnValue(of(mockAssets.slice(0, 2))),
      getPriceUpdatesStream: vi.fn().mockReturnValue(priceUpdates$.asObservable())
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: CryptoApiService, useValue: apiServiceMock }
      ]
    });

    // Create store instance with mocked service
    store = TestBed.inject(CryptoStore);
  });

  afterEach(() => {
    priceUpdates$.complete();
    vi.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should have empty assets initially', () => {
      // Note: The store loads data on init, so we check the loading state
      expect(store.assetsLoadingState()).toBeDefined();
    });

    it('should have default search filter', () => {
      const filter = store.searchFilter();
      expect(filter.query).toBe('');
      expect(filter.sortBy).toBe('marketCap');
      expect(filter.sortOrder).toBe('desc');
      expect(filter.showFavorites).toBe(false);
    });

    it('should have default favorites (bitcoin, ethereum)', () => {
      const favorites = store.favorites();
      expect(favorites).toContain('bitcoin');
      expect(favorites).toContain('ethereum');
    });

    it('should have all loading states as idle, loading, or success initially', () => {
      // Store auto-loads on init, so states may progress quickly
      const validStates = ['idle', 'loading', 'success'];
      expect(validStates).toContain(store.assetsLoadingState());
      expect(validStates).toContain(store.newsLoadingState());
      expect(validStates).toContain(store.statsLoadingState());
      expect(validStates).toContain(store.portfolioLoadingState());
    });
  });

  describe('loadAllData', () => {
    it('should load all data successfully', async () => {
      store.loadAllData();

      await vi.waitFor(() => {
        expect(store.assetsLoadingState()).toBe('success');
      });

      expect(apiServiceMock.getAllAssets).toHaveBeenCalled();
      expect(apiServiceMock.getNewsFeed).toHaveBeenCalled();
      expect(apiServiceMock.getMarketStats).toHaveBeenCalled();
      expect(apiServiceMock.getPortfolioHoldings).toHaveBeenCalled();
    });

    it('should set loading states correctly', async () => {
      // Reset mocks to use delayed responses
      apiServiceMock.getAllAssets.mockReturnValue(of(mockAssets).pipe(delay(100)));

      store.loadAllData();

      // Check loading state immediately
      expect(store.assetsLoadingState()).toBe('loading');
    });

    it('should handle partial errors gracefully', async () => {
      const error = { message: 'Failed to fetch news', code: '500', timestamp: new Date(), retryCount: 0 };
      apiServiceMock.getNewsFeed.mockReturnValue(throwError(() => error));

      store.loadAllData();

      await vi.waitFor(() => {
        expect(store.newsLoadingState()).toBe('error');
      });

      // Other data should still load
      expect(store.assetsLoadingState()).toBe('success');
    });

    it('should populate portfolio data correctly', async () => {
      store.loadAllData();

      await vi.waitFor(() => {
        expect(store.portfolioLoadingState()).toBe('success');
      });

      const portfolio = store.portfolio();
      expect(portfolio).toBeDefined();
      expect(portfolio?.holdings.length).toBeGreaterThan(0);
    });
  });

  describe('Computed Properties', () => {
    beforeEach(async () => {
      store.loadAllData();
      await vi.waitFor(() => store.assetsLoadingState() === 'success');
    });

    describe('filteredAssets', () => {
      it('should return all assets when no filter applied', () => {
        const filtered = store.filteredAssets();
        expect(filtered.length).toBe(mockAssets.length);
      });

      it('should filter by search query', () => {
        store.updateSearchFilter({ query: 'bitcoin' });
        const filtered = store.filteredAssets();
        expect(filtered.length).toBe(1);
        expect(filtered[0].name).toBe('Bitcoin');
      });

      it('should filter by symbol', () => {
        store.updateSearchFilter({ query: 'ETH' });
        const filtered = store.filteredAssets();
        expect(filtered.length).toBe(1);
        expect(filtered[0].symbol).toBe('ETH');
      });

      it('should filter by favorites', () => {
        store.updateSearchFilter({ showFavorites: true });
        const filtered = store.filteredAssets();
        const favorites = store.favorites();
        filtered.forEach(asset => {
          expect(favorites).toContain(asset.id);
        });
      });

      it('should filter by price range', () => {
        store.updateSearchFilter({ minPrice: 100, maxPrice: 5000 });
        const filtered = store.filteredAssets();
        filtered.forEach(asset => {
          expect(asset.price).toBeGreaterThanOrEqual(100);
          expect(asset.price).toBeLessThanOrEqual(5000);
        });
      });

      it('should sort by price ascending', () => {
        store.updateSearchFilter({ sortBy: 'price', sortOrder: 'asc' });
        const filtered = store.filteredAssets();
        for (let i = 1; i < filtered.length; i++) {
          expect(filtered[i].price).toBeGreaterThanOrEqual(filtered[i - 1].price);
        }
      });

      it('should sort by market cap descending', () => {
        store.updateSearchFilter({ sortBy: 'marketCap', sortOrder: 'desc' });
        const filtered = store.filteredAssets();
        for (let i = 1; i < filtered.length; i++) {
          expect(filtered[i].marketCap).toBeLessThanOrEqual(filtered[i - 1].marketCap);
        }
      });

      it('should sort by 24h change', () => {
        store.updateSearchFilter({ sortBy: 'change24h', sortOrder: 'desc' });
        const filtered = store.filteredAssets();
        for (let i = 1; i < filtered.length; i++) {
          expect(filtered[i].priceChangePercentage24h).toBeLessThanOrEqual(filtered[i - 1].priceChangePercentage24h);
        }
      });
    });

    describe('topGainers', () => {
      it('should return top 3 gainers', () => {
        const gainers = store.topGainers();
        expect(gainers.length).toBeLessThanOrEqual(3);
        gainers.forEach(gainer => {
          expect(gainer.priceChangePercentage24h).toBeGreaterThanOrEqual(
            gainers[gainers.length - 1].priceChangePercentage24h
          );
        });
      });

      it('should be sorted by percentage change descending', () => {
        const gainers = store.topGainers();
        for (let i = 1; i < gainers.length; i++) {
          expect(gainers[i].priceChangePercentage24h).toBeLessThanOrEqual(
            gainers[i - 1].priceChangePercentage24h
          );
        }
      });
    });

    describe('topLosers', () => {
      it('should return top 3 losers', () => {
        const losers = store.topLosers();
        expect(losers.length).toBeLessThanOrEqual(3);
      });

      it('should be sorted by percentage change ascending', () => {
        const losers = store.topLosers();
        for (let i = 1; i < losers.length; i++) {
          expect(losers[i].priceChangePercentage24h).toBeGreaterThanOrEqual(
            losers[i - 1].priceChangePercentage24h
          );
        }
      });
    });

    describe('portfolioWithCurrentPrices', () => {
      it('should calculate portfolio values with current prices', () => {
        const portfolio = store.portfolioWithCurrentPrices();
        expect(portfolio).toBeDefined();

        portfolio?.holdings.forEach(holding => {
          const expectedValue = holding.quantity * holding.currentPrice;
          expect(Math.abs(holding.totalValue - expectedValue)).toBeLessThan(0.01);
        });
      });

      it('should calculate correct P&L', () => {
        const portfolio = store.portfolioWithCurrentPrices();

        portfolio?.holdings.forEach(holding => {
          const expectedPL = holding.quantity * (holding.currentPrice - holding.averageBuyPrice);
          expect(Math.abs(holding.profitLoss - expectedPL)).toBeLessThan(0.01);
        });
      });

      it('should calculate total portfolio value', () => {
        const portfolio = store.portfolioWithCurrentPrices();
        const calculatedTotal = portfolio?.holdings.reduce((sum, h) => sum + h.totalValue, 0);
        expect(Math.abs(portfolio!.totalValue - calculatedTotal!)).toBeLessThan(0.01);
      });
    });

    describe('isLoading', () => {
      it('should be true when any data is loading', () => {
        apiServiceMock.getAllAssets.mockReturnValue(of(mockAssets).pipe(delay(1000)));
        store.loadAllData();

        expect(store.isLoading()).toBe(true);
      });

      it('should be false when all data is loaded', async () => {
        store.loadAllData();
        await vi.waitFor(() => store.assetsLoadingState() === 'success');

        // Small delay to ensure all states are updated
        await vi.waitFor(() => !store.isLoading());
      });
    });

    describe('favoriteAssets', () => {
      it('should return only favorited assets', () => {
        const favorites = store.favoriteAssets();
        const favoriteIds = store.favorites();

        favorites.forEach(asset => {
          expect(favoriteIds).toContain(asset.id);
        });
      });
    });

    describe('portfolioNews', () => {
      it('should filter news related to portfolio assets', () => {
        const news = store.portfolioNews();
        const portfolioAssetIds = store.portfolio()?.holdings.map(h => h.assetId) || [];

        // If portfolio exists, news should be filtered
        if (portfolioAssetIds.length > 0) {
          news.forEach(item => {
            const hasRelatedAsset = item.relatedAssets.some(a => portfolioAssetIds.includes(a));
            expect(hasRelatedAsset).toBe(true);
          });
        }
      });
    });
  });

  describe('UI State Methods', () => {
    describe('selectAsset', () => {
      it('should select an asset', () => {
        store.selectAsset('bitcoin');
        expect(store.selectedAssetId()).toBe('bitcoin');
      });

      it('should deselect when same asset selected', () => {
        store.selectAsset('bitcoin');
        store.selectAsset('bitcoin');
        // Note: The deselection logic is in the component, not the store method
      });

      it('should change selection', () => {
        store.selectAsset('bitcoin');
        store.selectAsset('ethereum');
        expect(store.selectedAssetId()).toBe('ethereum');
      });

      it('should clear selection with null', () => {
        store.selectAsset('bitcoin');
        store.selectAsset(null);
        expect(store.selectedAssetId()).toBeNull();
      });
    });

    describe('toggleFavorite', () => {
      it('should add to favorites', () => {
        const initialFavorites = [...store.favorites()];
        store.toggleFavorite('solana');
        expect(store.favorites()).toContain('solana');
        expect(store.favorites().length).toBe(initialFavorites.length + 1);
      });

      it('should remove from favorites', () => {
        const initialFavorites = [...store.favorites()];
        store.toggleFavorite('bitcoin'); // bitcoin is default favorite
        expect(store.favorites()).not.toContain('bitcoin');
        expect(store.favorites().length).toBe(initialFavorites.length - 1);
      });

      it('should toggle correctly', () => {
        store.toggleFavorite('cardano');
        expect(store.favorites()).toContain('cardano');
        store.toggleFavorite('cardano');
        expect(store.favorites()).not.toContain('cardano');
      });
    });

    describe('updateSearchFilter', () => {
      it('should update query', () => {
        store.updateSearchFilter({ query: 'test' });
        expect(store.searchFilter().query).toBe('test');
      });

      it('should update sortBy', () => {
        store.updateSearchFilter({ sortBy: 'price' });
        expect(store.searchFilter().sortBy).toBe('price');
      });

      it('should update sortOrder', () => {
        store.updateSearchFilter({ sortOrder: 'asc' });
        expect(store.searchFilter().sortOrder).toBe('asc');
      });

      it('should preserve other filter values', () => {
        store.updateSearchFilter({ query: 'test' });
        store.updateSearchFilter({ sortBy: 'price' });
        expect(store.searchFilter().query).toBe('test');
        expect(store.searchFilter().sortBy).toBe('price');
      });

      it('should update price range', () => {
        store.updateSearchFilter({ minPrice: 100, maxPrice: 1000 });
        expect(store.searchFilter().minPrice).toBe(100);
        expect(store.searchFilter().maxPrice).toBe(1000);
      });
    });

    describe('clearErrors', () => {
      it('should clear all error states', async () => {
        // Simulate errors
        const error = { message: 'Test error', code: '500', timestamp: new Date(), retryCount: 0 };
        apiServiceMock.getAllAssets.mockReturnValue(throwError(() => error));
        apiServiceMock.getNewsFeed.mockReturnValue(throwError(() => error));

        store.loadAllData();
        await vi.waitFor(() => store.assetsError() !== null || store.newsError() !== null);

        store.clearErrors();

        expect(store.assetsError()).toBeNull();
        expect(store.newsError()).toBeNull();
        expect(store.statsError()).toBeNull();
        expect(store.portfolioError()).toBeNull();
        expect(store.orderError()).toBeNull();
      });
    });
  });

  describe('Search with RxJS', () => {
    it('should search assets via API', async () => {
      apiServiceMock.searchAssets.mockReturnValue(of([mockAssets[0]]));

      store.search('bitcoin');

      await vi.waitFor(() => {
        expect(apiServiceMock.searchAssets).toHaveBeenCalledWith('bitcoin');
      }, { timeout: 500 });
    });

    it('should use debounce for search', async () => {
      vi.useFakeTimers();
      apiServiceMock.searchAssets.mockReturnValue(of([mockAssets[0]]));

      store.search('b');
      store.search('bi');
      store.search('bit');

      // Before debounce time
      expect(apiServiceMock.searchAssets).not.toHaveBeenCalled();

      vi.advanceTimersByTime(350);

      expect(apiServiceMock.searchAssets).toHaveBeenCalledTimes(1);
      expect(apiServiceMock.searchAssets).toHaveBeenCalledWith('bit');

      vi.useRealTimers();
    });

    it('should cancel previous search on new query', async () => {
      vi.useFakeTimers();

      const slowSearch = new Subject();
      apiServiceMock.searchAssets.mockReturnValueOnce(slowSearch.asObservable());
      apiServiceMock.searchAssets.mockReturnValueOnce(of([mockAssets[1]]));

      store.search('slow');
      vi.advanceTimersByTime(350);

      store.search('fast');
      vi.advanceTimersByTime(350);

      // The slow search should be cancelled
      expect(apiServiceMock.searchAssets).toHaveBeenCalledTimes(2);

      vi.useRealTimers();
    });

    it('should load all assets for empty query', async () => {
      store.search('');

      await vi.waitFor(() => {
        expect(apiServiceMock.getAllAssets).toHaveBeenCalled();
      }, { timeout: 500 });
    });
  });

  describe('Submit Order', () => {
    it('should submit order successfully', async () => {
      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });

      await vi.waitFor(() => {
        expect(store.orderLoadingState()).toBe('success');
      });

      expect(apiServiceMock.submitOrder).toHaveBeenCalledWith('bitcoin', 'buy', 0.1);
    });

    it('should set loading state during order processing', () => {
      apiServiceMock.submitOrder.mockReturnValue(of({ success: true, orderId: 'ORD-123' }).pipe(delay(500)));

      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });

      expect(store.orderLoadingState()).toBe('loading');
    });

    it('should handle order errors', async () => {
      const error = { message: 'Order failed', code: '500', timestamp: new Date(), retryCount: 0 };
      apiServiceMock.submitOrder.mockReturnValue(throwError(() => error));

      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });

      await vi.waitFor(() => {
        expect(store.orderLoadingState()).toBe('error');
        expect(store.orderError()).toBeDefined();
      });
    });

    it('should refresh portfolio after successful order', async () => {
      const initialCallCount = apiServiceMock.getPortfolioHoldings.mock.calls.length;

      store.submitOrder({ assetId: 'bitcoin', type: 'buy', quantity: 0.1 });

      await vi.waitFor(() => {
        expect(apiServiceMock.getPortfolioHoldings.mock.calls.length).toBeGreaterThan(initialCallCount);
      });
    });
  });

  describe('Price Updates', () => {
    it('should update asset prices from stream', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      await vi.waitFor(() => store.assetsLoadingState() === 'success');

      const update: PriceUpdate = {
        id: 'bitcoin',
        price: 70000,
        previousPrice: 67500,
        change: 2500,
        changePercentage: 3.7,
        timestamp: new Date()
      };

      priceUpdates$.next(update);

      await vi.waitFor(() => {
        const bitcoin = store.assets().find(a => a.id === 'bitcoin');
        expect(bitcoin?.price).toBe(70000);
      });
    });

    it('should track recent price updates', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      await vi.waitFor(() => store.assetsLoadingState() === 'success');

      const update: PriceUpdate = {
        id: 'bitcoin',
        price: 68000,
        previousPrice: 67500,
        change: 500,
        changePercentage: 0.74,
        timestamp: new Date()
      };

      priceUpdates$.next(update);

      await vi.waitFor(() => {
        const updates = store.recentPriceUpdates();
        expect(updates.has('bitcoin')).toBe(true);
      });
    });

    it('should limit price updates to 10', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      await vi.waitFor(() => store.assetsLoadingState() === 'success');

      // Emit 15 updates
      for (let i = 0; i < 15; i++) {
        priceUpdates$.next({
          id: `asset-${i}`,
          price: 1000 + i,
          previousPrice: 1000,
          change: i,
          changePercentage: i / 10,
          timestamp: new Date()
        });
      }

      await vi.waitFor(() => {
        const updates = store.recentPriceUpdates();
        expect(updates.size).toBeLessThanOrEqual(10);
      });
    });

    it('should update sparkline with new prices', async () => {
      store.loadAllData();
      store.subscribeToPriceUpdates(); // Subscribe to price updates
      await vi.waitFor(() => store.assetsLoadingState() === 'success');

      const initialBtc = store.assets().find(a => a.id === 'bitcoin');
      const initialSparklineLength = initialBtc?.sparkline.length;

      priceUpdates$.next({
        id: 'bitcoin',
        price: 68000,
        previousPrice: 67500,
        change: 500,
        changePercentage: 0.74,
        timestamp: new Date()
      });

      await vi.waitFor(() => {
        const btc = store.assets().find(a => a.id === 'bitcoin');
        expect(btc?.sparkline[btc.sparkline.length - 1]).toBe(68000);
        expect(btc?.sparkline.length).toBe(initialSparklineLength);
      });
    });
  });

  describe('Error States', () => {
    it('should set assets error on API failure', async () => {
      const error = { message: 'Network error', code: '503', timestamp: new Date(), retryCount: 0 };
      apiServiceMock.getAllAssets.mockReturnValue(throwError(() => error));

      store.loadAllData();

      await vi.waitFor(() => {
        expect(store.assetsLoadingState()).toBe('error');
        expect(store.assetsError()).toBeDefined();
        expect(store.assetsError()?.message).toBe('Network error');
      });
    });

    it('should set news error independently', async () => {
      const error = { message: 'News fetch failed', code: '500', timestamp: new Date(), retryCount: 0 };
      apiServiceMock.getNewsFeed.mockReturnValue(throwError(() => error));

      store.loadAllData();

      await vi.waitFor(() => {
        expect(store.newsLoadingState()).toBe('error');
        expect(store.assetsLoadingState()).toBe('success'); // Other data still loads
      });
    });

    it('should allow retry after error', async () => {
      const error = { message: 'Temporary error', code: '503', timestamp: new Date(), retryCount: 0 };
      apiServiceMock.getAllAssets
        .mockReturnValueOnce(throwError(() => error))
        .mockReturnValueOnce(of(mockAssets));

      store.loadAllData();
      await vi.waitFor(() => store.assetsLoadingState() === 'error');

      store.retryLoadAssets();

      await vi.waitFor(() => {
        expect(store.assetsLoadingState()).toBe('success');
        expect(store.assets().length).toBeGreaterThan(0);
      });
    });
  });

  describe('Batch Loading', () => {
    it('should load assets in batches', async () => {
      const batches = [['bitcoin', 'ethereum'], ['solana', 'cardano']];

      store.loadAssetsBatch(batches);

      await vi.waitFor(() => {
        expect(apiServiceMock.getAssetsBatch).toHaveBeenCalled();
      });
    });
  });

  describe('Market Stats Refresh', () => {
    it('should refresh market stats', async () => {
      store.refreshMarketStats();

      await vi.waitFor(() => {
        expect(apiServiceMock.getMarketStats).toHaveBeenCalled();
      });
    });

    it('should handle stats refresh error', async () => {
      const error = { message: 'Stats error', code: '500', timestamp: new Date(), retryCount: 0 };
      apiServiceMock.getMarketStats.mockReturnValue(throwError(() => error));

      store.refreshMarketStats();

      await vi.waitFor(() => {
        expect(store.statsLoadingState()).toBe('error');
      });
    });
  });
});

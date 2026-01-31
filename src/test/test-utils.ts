import { vi } from 'vitest';
import { of, delay, throwError, Observable, Subject } from 'rxjs';
import { CryptoAsset, NewsItem, MarketStats, PortfolioHolding, PriceUpdate } from '../app/models/crypto.model';

/**
 * Test utilities and mock factories for crypto-dashboard tests
 */

// Mock Data Factories
export function createMockAsset(overrides: Partial<CryptoAsset> = {}): CryptoAsset {
  return {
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
    lastUpdated: new Date(),
    ...overrides
  };
}

export function createMockNews(overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id: 'news-1',
    title: 'Test News Article',
    source: 'TestSource',
    url: 'https://test.com/news',
    publishedAt: new Date(),
    sentiment: 'positive',
    relatedAssets: ['bitcoin'],
    ...overrides
  };
}

export function createMockStats(overrides: Partial<MarketStats> = {}): MarketStats {
  return {
    totalMarketCap: 1835000000000,
    total24hVolume: 49090000000,
    btcDominance: 52.3,
    activeAssets: 8,
    lastUpdated: new Date(),
    ...overrides
  };
}

export function createMockHolding(overrides: Partial<PortfolioHolding> = {}): PortfolioHolding {
  const quantity = overrides.quantity ?? 0.5;
  const averageBuyPrice = overrides.averageBuyPrice ?? 45000;
  const currentPrice = overrides.currentPrice ?? 67500;
  const totalValue = quantity * currentPrice;
  const profitLoss = quantity * (currentPrice - averageBuyPrice);
  const profitLossPercentage = ((currentPrice - averageBuyPrice) / averageBuyPrice) * 100;

  return {
    assetId: 'bitcoin',
    symbol: 'BTC',
    name: 'Bitcoin',
    quantity,
    averageBuyPrice,
    currentPrice,
    totalValue,
    profitLoss,
    profitLossPercentage,
    ...overrides
  };
}

export function createMockPriceUpdate(overrides: Partial<PriceUpdate> = {}): PriceUpdate {
  return {
    id: 'bitcoin',
    price: 68000,
    previousPrice: 67500,
    change: 500,
    changePercentage: 0.74,
    timestamp: new Date(),
    ...overrides
  };
}

// Mock Service Factory
export function createMockCryptoApiService() {
  const priceUpdates$ = new Subject<PriceUpdate>();

  return {
    getAllAssets: vi.fn().mockReturnValue(of([
      createMockAsset(),
      createMockAsset({ id: 'ethereum', symbol: 'ETH', name: 'Ethereum', price: 3450 })
    ])),
    getAssetById: vi.fn().mockImplementation((id: string) => {
      if (id === 'bitcoin') return of(createMockAsset());
      if (id === 'ethereum') return of(createMockAsset({ id: 'ethereum', symbol: 'ETH', name: 'Ethereum', price: 3450 }));
      return throwError(() => new Error(`Asset ${id} not found`));
    }),
    searchAssets: vi.fn().mockImplementation((query: string) => {
      const assets = [createMockAsset(), createMockAsset({ id: 'ethereum', symbol: 'ETH', name: 'Ethereum' })];
      const filtered = assets.filter(a =>
        a.name.toLowerCase().includes(query.toLowerCase()) ||
        a.symbol.toLowerCase().includes(query.toLowerCase())
      );
      return of(filtered).pipe(delay(100));
    }),
    getNewsFeed: vi.fn().mockReturnValue(of([createMockNews()])),
    getMarketStats: vi.fn().mockReturnValue(of(createMockStats())),
    getPortfolioHoldings: vi.fn().mockReturnValue(of([createMockHolding()])),
    submitOrder: vi.fn().mockReturnValue(
      of({ success: true, orderId: `ORD-${Date.now()}` }).pipe(delay(500))
    ),
    getAssetsBatch: vi.fn().mockImplementation((ids: string[]) => {
      const assets = [createMockAsset(), createMockAsset({ id: 'ethereum', symbol: 'ETH', name: 'Ethereum' })];
      return of(assets.filter(a => ids.includes(a.id)));
    }),
    getPriceUpdatesStream: vi.fn().mockReturnValue(priceUpdates$.asObservable()),
    // Expose subject for testing
    _priceUpdates$: priceUpdates$
  };
}

// Response helpers
export function successResponse<T>(data: T, delayMs = 0): Observable<T> {
  return delayMs > 0 ? of(data).pipe(delay(delayMs)) : of(data);
}

export function errorResponse(message: string, code = '500', delayMs = 0): Observable<never> {
  const error = {
    message,
    code,
    timestamp: new Date(),
    retryCount: 0
  };
  return delayMs > 0
    ? throwError(() => error).pipe(delay(delayMs))
    : throwError(() => error);
}

// Timer helpers for Vitest
export function advanceTimers(ms: number): void {
  vi.advanceTimersByTime(ms);
}

export function waitForAsync(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

// Assertion helpers
export function expectLoadingState(state: string, expected: string): void {
  if (state !== expected) {
    throw new Error(`Expected loading state "${expected}" but got "${state}"`);
  }
}

export function expectArrayLength<T>(arr: T[], expected: number): void {
  if (arr.length !== expected) {
    throw new Error(`Expected array length ${expected} but got ${arr.length}`);
  }
}

// P&L calculation helper for test verification
export function calculatePL(quantity: number, currentPrice: number, avgBuyPrice: number) {
  const profitLoss = quantity * (currentPrice - avgBuyPrice);
  const profitLossPercentage = ((currentPrice - avgBuyPrice) / avgBuyPrice) * 100;
  return { profitLoss, profitLossPercentage };
}

// Filter test data generator
export function generateTestAssets(count: number): CryptoAsset[] {
  return Array.from({ length: count }, (_, i) => createMockAsset({
    id: `asset-${i}`,
    symbol: `SYM${i}`,
    name: `Asset ${i}`,
    price: 1000 + i * 100,
    priceChangePercentage24h: (Math.random() - 0.5) * 20,
    marketCap: 1000000000 + i * 100000000,
    volume24h: 10000000 + i * 1000000
  }));
}

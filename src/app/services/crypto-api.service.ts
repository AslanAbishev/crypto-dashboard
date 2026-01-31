import { Injectable, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  Observable,
  interval,
  BehaviorSubject,
  throwError,
  of,
  timer,
  Subject,
  EMPTY
} from 'rxjs';
import {
  map,
  catchError,
  retry,
  retryWhen,
  delay,
  take,
  tap,
  scan,
  shareReplay,
  switchMap,
  startWith,
  distinctUntilChanged
} from 'rxjs/operators';
import {
  CryptoAsset,
  PriceUpdate,
  NewsItem,
  MarketStats,
  PortfolioHolding,
  ApiError
} from '../models/crypto.model';

// Fixed timestamp for SSR to prevent hydration mismatch
const SSR_TIMESTAMP = new Date('2024-01-15T12:00:00Z');

// Mock data for cryptocurrencies - using fixed timestamps for SSR compatibility
const MOCK_CRYPTOS: CryptoAsset[] = [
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
    lastUpdated: SSR_TIMESTAMP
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
    lastUpdated: SSR_TIMESTAMP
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
    lastUpdated: SSR_TIMESTAMP
  },
  {
    id: 'cardano',
    symbol: 'ADA',
    name: 'Cardano',
    price: 0.62,
    priceChange24h: 0.03,
    priceChangePercentage24h: 5.08,
    marketCap: 22000000000,
    volume24h: 890000000,
    circulatingSupply: 35500000000,
    sparkline: [0.58, 0.59, 0.60, 0.61, 0.615, 0.62],
    lastUpdated: SSR_TIMESTAMP
  },
  {
    id: 'polkadot',
    symbol: 'DOT',
    name: 'Polkadot',
    price: 8.45,
    priceChange24h: -0.32,
    priceChangePercentage24h: -3.65,
    marketCap: 11500000000,
    volume24h: 520000000,
    circulatingSupply: 1360000000,
    sparkline: [8.80, 8.70, 8.60, 8.50, 8.48, 8.45],
    lastUpdated: SSR_TIMESTAMP
  },
  {
    id: 'avalanche',
    symbol: 'AVAX',
    name: 'Avalanche',
    price: 42.30,
    priceChange24h: 2.15,
    priceChangePercentage24h: 5.35,
    marketCap: 16800000000,
    volume24h: 780000000,
    circulatingSupply: 397000000,
    sparkline: [40.00, 40.50, 41.20, 41.80, 42.10, 42.30],
    lastUpdated: SSR_TIMESTAMP
  },
  {
    id: 'chainlink',
    symbol: 'LINK',
    name: 'Chainlink',
    price: 18.75,
    priceChange24h: 0.85,
    priceChangePercentage24h: 4.75,
    marketCap: 11000000000,
    volume24h: 650000000,
    circulatingSupply: 587000000,
    sparkline: [17.80, 18.00, 18.20, 18.50, 18.65, 18.75],
    lastUpdated: SSR_TIMESTAMP
  },
  {
    id: 'ripple',
    symbol: 'XRP',
    name: 'XRP',
    price: 0.54,
    priceChange24h: -0.02,
    priceChangePercentage24h: -3.57,
    marketCap: 29000000000,
    volume24h: 1200000000,
    circulatingSupply: 54000000000,
    sparkline: [0.56, 0.555, 0.55, 0.545, 0.542, 0.54],
    lastUpdated: SSR_TIMESTAMP
  }
];

// Mock news with fixed timestamps for SSR
const MOCK_NEWS: NewsItem[] = [
  {
    id: 'news-1',
    title: 'Bitcoin Reaches New Monthly High Amid ETF Inflows',
    source: 'CryptoNews',
    url: '#',
    publishedAt: new Date('2024-01-15T11:00:00Z'),
    sentiment: 'positive',
    relatedAssets: ['bitcoin']
  },
  {
    id: 'news-2',
    title: 'Ethereum Layer 2 Solutions See Record Activity',
    source: 'BlockchainToday',
    url: '#',
    publishedAt: new Date('2024-01-15T10:00:00Z'),
    sentiment: 'positive',
    relatedAssets: ['ethereum']
  },
  {
    id: 'news-3',
    title: 'Regulatory Concerns Impact XRP Trading Volume',
    source: 'CoinDesk',
    url: '#',
    publishedAt: new Date('2024-01-15T09:00:00Z'),
    sentiment: 'negative',
    relatedAssets: ['ripple']
  },
  {
    id: 'news-4',
    title: 'Solana Network Upgrades Improve Transaction Speed',
    source: 'DeFi Pulse',
    url: '#',
    publishedAt: new Date('2024-01-15T08:00:00Z'),
    sentiment: 'positive',
    relatedAssets: ['solana']
  },
  {
    id: 'news-5',
    title: 'Market Analysis: Altcoins Show Mixed Performance',
    source: 'CryptoAnalytics',
    url: '#',
    publishedAt: new Date('2024-01-15T07:00:00Z'),
    sentiment: 'neutral',
    relatedAssets: ['cardano', 'polkadot', 'avalanche']
  }
];

@Injectable({
  providedIn: 'root'
})
export class CryptoApiService {
  private readonly isBrowser: boolean;

  private priceUpdates$ = new Subject<PriceUpdate>();
  private cryptoCache = new Map<string, CryptoAsset>();
  private simulationRunning = false;
  private errorSimulationCounter = 0;

  constructor(@Inject(PLATFORM_ID) platformId: object) {
    // Check platform using injected PLATFORM_ID
    this.isBrowser = isPlatformBrowser(platformId);

    // Initialize cache with mock data
    MOCK_CRYPTOS.forEach(crypto => {
      this.cryptoCache.set(crypto.id, { ...crypto });
    });
  }

  /**
   * Get current timestamp - uses fixed time on server, real time on client
   */
  private getCurrentTimestamp(): Date {
    return this.isBrowser ? new Date() : SSR_TIMESTAMP;
  }

  /**
   * Fetches all cryptocurrency assets
   * Implements retry logic with exponential backoff
   */
  getAllAssets(): Observable<CryptoAsset[]> {
    return this.simulateHttpRequest<CryptoAsset[]>(
      () => Array.from(this.cryptoCache.values()),
      'getAllAssets'
    ).pipe(
      // Retry with exponential backoff on failure
      retryWhen(errors =>
        errors.pipe(
          scan((retryCount, error) => {
            if (retryCount >= 3) {
              throw error;
            }
            console.log(`Retry attempt ${retryCount + 1} for getAllAssets`);
            return retryCount + 1;
          }, 0),
          delay(1000) // Wait 1 second between retries
        )
      ),
      shareReplay(1)
    );
  }

  /**
   * Fetches a single asset by ID
   * Uses retry operator for resilience
   */
  getAssetById(id: string): Observable<CryptoAsset> {
    return this.simulateHttpRequest<CryptoAsset>(
      () => {
        const asset = this.cryptoCache.get(id);
        if (!asset) {
          throw new Error(`Asset ${id} not found`);
        }
        return asset;
      },
      `getAssetById:${id}`
    ).pipe(
      retry({
        count: 3,
        delay: (error, retryCount) => {
          console.log(`Retry ${retryCount} for getAssetById:${id}`);
          return timer(retryCount * 500);
        }
      })
    );
  }

  /**
   * Search assets by query string
   * Used with switchMap to cancel previous requests
   */
  searchAssets(query: string): Observable<CryptoAsset[]> {
    return this.simulateHttpRequest<CryptoAsset[]>(
      () => {
        const lowercaseQuery = query.toLowerCase();
        return Array.from(this.cryptoCache.values()).filter(
          asset =>
            asset.name.toLowerCase().includes(lowercaseQuery) ||
            asset.symbol.toLowerCase().includes(lowercaseQuery)
        );
      },
      `searchAssets:${query}`,
      300 // Simulate network delay
    );
  }

  /**
   * Real-time price updates stream
   * Simulates WebSocket-like behavior
   * Only runs in browser environment
   */
  getPriceUpdatesStream(): Observable<PriceUpdate> {
    // Don't run price simulation on server
    if (!this.isBrowser) {
      return EMPTY;
    }

    if (!this.simulationRunning) {
      this.startPriceSimulation();
    }
    return this.priceUpdates$.asObservable();
  }

  /**
   * Get market statistics
   * Uses forkJoin-compatible endpoint
   */
  getMarketStats(): Observable<MarketStats> {
    return this.simulateHttpRequest<MarketStats>(
      () => ({
        totalMarketCap: Array.from(this.cryptoCache.values()).reduce(
          (sum, a) => sum + a.marketCap,
          0
        ),
        total24hVolume: Array.from(this.cryptoCache.values()).reduce(
          (sum, a) => sum + a.volume24h,
          0
        ),
        btcDominance: 52.3,
        activeAssets: this.cryptoCache.size,
        lastUpdated: this.getCurrentTimestamp()
      }),
      'getMarketStats'
    );
  }

  /**
   * Get news feed
   * Used for combineLatest demonstration
   */
  getNewsFeed(): Observable<NewsItem[]> {
    return this.simulateHttpRequest<NewsItem[]>(
      () => MOCK_NEWS,
      'getNewsFeed',
      200
    ).pipe(
      retry(2),
      catchError(this.handleError.bind(this))
    );
  }

  /**
   * Get portfolio holdings
   * Used with withLatestFrom for combining with current prices
   */
  getPortfolioHoldings(): Observable<PortfolioHolding[]> {
    return this.simulateHttpRequest<PortfolioHolding[]>(
      () => [
        {
          assetId: 'bitcoin',
          symbol: 'BTC',
          name: 'Bitcoin',
          quantity: 0.5,
          averageBuyPrice: 45000,
          currentPrice: this.cryptoCache.get('bitcoin')?.price || 67500,
          totalValue: 0,
          profitLoss: 0,
          profitLossPercentage: 0
        },
        {
          assetId: 'ethereum',
          symbol: 'ETH',
          name: 'Ethereum',
          quantity: 5,
          averageBuyPrice: 2800,
          currentPrice: this.cryptoCache.get('ethereum')?.price || 3450,
          totalValue: 0,
          profitLoss: 0,
          profitLossPercentage: 0
        },
        {
          assetId: 'solana',
          symbol: 'SOL',
          name: 'Solana',
          quantity: 20,
          averageBuyPrice: 120,
          currentPrice: this.cryptoCache.get('solana')?.price || 178,
          totalValue: 0,
          profitLoss: 0,
          profitLossPercentage: 0
        }
      ].map(holding => ({
        ...holding,
        totalValue: holding.quantity * holding.currentPrice,
        profitLoss:
          holding.quantity * (holding.currentPrice - holding.averageBuyPrice),
        profitLossPercentage:
          ((holding.currentPrice - holding.averageBuyPrice) /
            holding.averageBuyPrice) *
          100
      })),
      'getPortfolioHoldings'
    );
  }

  /**
   * Submit a trade order
   * Used with exhaustMap to prevent duplicate submissions
   */
  submitOrder(
    assetId: string,
    type: 'buy' | 'sell',
    quantity: number
  ): Observable<{ success: boolean; orderId: string }> {
    // Generate deterministic order ID for SSR
    const orderId = this.isBrowser
      ? `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      : `ORD-SSR-${assetId}-${type}`;

    return this.simulateHttpRequest(
      () => ({
        success: true,
        orderId
      }),
      `submitOrder:${assetId}:${type}`,
      1000 // Longer delay for order processing
    ).pipe(
      retry(2),
      catchError(this.handleError.bind(this))
    );
  }

  /**
   * Batch fetch multiple assets
   * Used with concatMap for sequential processing
   */
  getAssetsBatch(ids: string[]): Observable<CryptoAsset[]> {
    return this.simulateHttpRequest<CryptoAsset[]>(
      () =>
        ids
          .map(id => this.cryptoCache.get(id))
          .filter((a): a is CryptoAsset => a !== undefined),
      `getAssetsBatch:${ids.join(',')}`,
      150
    );
  }

  // Private methods

  private startPriceSimulation(): void {
    this.simulationRunning = true;

    // Simulate price updates every 500ms
    interval(500).subscribe(() => {
      const assets = Array.from(this.cryptoCache.values());
      const randomAsset = assets[Math.floor(Math.random() * assets.length)];

      if (randomAsset) {
        const previousPrice = randomAsset.price;
        // Random price change between -2% and +2%
        const changePercent = (Math.random() - 0.5) * 4;
        const newPrice = previousPrice * (1 + changePercent / 100);
        const change = newPrice - previousPrice;

        // Update cache
        const updatedAsset: CryptoAsset = {
          ...randomAsset,
          price: newPrice,
          priceChange24h: randomAsset.priceChange24h + change,
          priceChangePercentage24h:
            ((randomAsset.priceChange24h + change) / previousPrice) * 100,
          sparkline: [...randomAsset.sparkline.slice(1), newPrice],
          lastUpdated: this.getCurrentTimestamp()
        };
        this.cryptoCache.set(randomAsset.id, updatedAsset);

        // Emit price update
        this.priceUpdates$.next({
          id: randomAsset.id,
          price: newPrice,
          previousPrice,
          change,
          changePercentage: changePercent,
          timestamp: this.getCurrentTimestamp()
        });
      }
    });
  }

  private simulateHttpRequest<T>(
    dataFn: () => T,
    operation: string,
    delayMs: number = 100
  ): Observable<T> {
    return new Observable<T>(observer => {
      // Simulate random errors (10% chance for demonstration)
      this.errorSimulationCounter++;
      const shouldFail =
        this.errorSimulationCounter % 10 === 0 && operation !== 'getPriceUpdatesStream';

      setTimeout(() => {
        if (shouldFail) {
          observer.error(
            new HttpErrorResponse({
              error: { message: 'Simulated network error' },
              status: 503,
              statusText: 'Service Unavailable'
            })
          );
        } else {
          try {
            observer.next(dataFn());
            observer.complete();
          } catch (error) {
            observer.error(error);
          }
        }
      }, delayMs);
    });
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    const apiError: ApiError = {
      message: error.error?.message || 'An unknown error occurred',
      code: error.status?.toString() || 'UNKNOWN',
      timestamp: this.getCurrentTimestamp(),
      retryCount: 0
    };

    console.error('API Error:', apiError);
    return throwError(() => apiError);
  }
}

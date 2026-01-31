import { http, HttpResponse, delay } from 'msw';
import { CryptoAsset, NewsItem, MarketStats, PortfolioHolding } from '../../app/models/crypto.model';

// Mock data for testing
export const mockCryptoAssets: CryptoAsset[] = [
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
  }
];

export const mockNews: NewsItem[] = [
  {
    id: 'news-1',
    title: 'Bitcoin Reaches New Monthly High',
    source: 'CryptoNews',
    url: '#',
    publishedAt: new Date(Date.now() - 3600000),
    sentiment: 'positive',
    relatedAssets: ['bitcoin']
  },
  {
    id: 'news-2',
    title: 'Ethereum Layer 2 Solutions Grow',
    source: 'BlockchainToday',
    url: '#',
    publishedAt: new Date(Date.now() - 7200000),
    sentiment: 'positive',
    relatedAssets: ['ethereum']
  }
];

export const mockMarketStats: MarketStats = {
  totalMarketCap: 1813000000000,
  total24hVolume: 48200000000,
  btcDominance: 52.3,
  activeAssets: 3,
  lastUpdated: new Date()
};

export const mockPortfolioHoldings: PortfolioHolding[] = [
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

// Base API URL (for E2E tests with real server)
const API_BASE = '/api';

// MSW Handlers for API mocking
export const handlers = [
  // Get all assets - success
  http.get(`${API_BASE}/assets`, async () => {
    await delay(100);
    return HttpResponse.json(mockCryptoAssets);
  }),

  // Get asset by ID
  http.get(`${API_BASE}/assets/:id`, async ({ params }) => {
    await delay(50);
    const assetId = params['id'] as string;
    const asset = mockCryptoAssets.find(a => a.id === assetId);
    if (!asset) {
      return new HttpResponse(null, { status: 404, statusText: 'Asset not found' });
    }
    return HttpResponse.json(asset);
  }),

  // Search assets
  http.get(`${API_BASE}/assets/search`, async ({ request }) => {
    await delay(300); // Simulate search delay
    const url = new URL(request.url);
    const query = url.searchParams.get('q')?.toLowerCase() || '';
    const filtered = mockCryptoAssets.filter(
      a => a.name.toLowerCase().includes(query) || a.symbol.toLowerCase().includes(query)
    );
    return HttpResponse.json(filtered);
  }),

  // Get news feed
  http.get(`${API_BASE}/news`, async () => {
    await delay(150);
    return HttpResponse.json(mockNews);
  }),

  // Get market stats
  http.get(`${API_BASE}/stats`, async () => {
    await delay(100);
    return HttpResponse.json(mockMarketStats);
  }),

  // Get portfolio holdings
  http.get(`${API_BASE}/portfolio`, async () => {
    await delay(100);
    return HttpResponse.json(mockPortfolioHoldings);
  }),

  // Submit order
  http.post(`${API_BASE}/orders`, async () => {
    await delay(1000); // Simulate order processing
    return HttpResponse.json({
      success: true,
      orderId: `ORD-${Date.now()}-test`
    });
  }),

  // Get assets batch
  http.post(`${API_BASE}/assets/batch`, async ({ request }) => {
    await delay(150);
    const { ids } = await request.json() as { ids: string[] };
    const assets = mockCryptoAssets.filter(a => ids.includes(a.id));
    return HttpResponse.json(assets);
  })
];

// Error scenario handlers
export const errorHandlers = {
  // 500 Internal Server Error for assets
  serverError500: http.get(`${API_BASE}/assets`, async () => {
    await delay(100);
    return new HttpResponse(
      JSON.stringify({ message: 'Internal Server Error', code: '500' }),
      { status: 500, statusText: 'Internal Server Error' }
    );
  }),

  // 404 Not Found for specific asset
  assetNotFound: http.get(`${API_BASE}/assets/:id`, async () => {
    await delay(50);
    return new HttpResponse(
      JSON.stringify({ message: 'Asset not found', code: '404' }),
      { status: 404, statusText: 'Not Found' }
    );
  }),

  // Network error simulation
  networkError: http.get(`${API_BASE}/assets`, async () => {
    await delay(100);
    return HttpResponse.error();
  }),

  // Slow response (for timeout testing)
  slowResponse: http.get(`${API_BASE}/assets`, async () => {
    await delay(5000); // 5 second delay
    return HttpResponse.json(mockCryptoAssets);
  }),

  // 503 Service Unavailable
  serviceUnavailable: http.get(`${API_BASE}/assets`, async () => {
    await delay(100);
    return new HttpResponse(
      JSON.stringify({ message: 'Service temporarily unavailable', code: '503' }),
      { status: 503, statusText: 'Service Unavailable' }
    );
  }),

  // Order failure
  orderError: http.post(`${API_BASE}/orders`, async () => {
    await delay(500);
    return new HttpResponse(
      JSON.stringify({ message: 'Order processing failed', code: '500' }),
      { status: 500, statusText: 'Internal Server Error' }
    );
  }),

  // News feed error
  newsError: http.get(`${API_BASE}/news`, async () => {
    await delay(100);
    return new HttpResponse(
      JSON.stringify({ message: 'Failed to fetch news', code: '503' }),
      { status: 503, statusText: 'Service Unavailable' }
    );
  }),

  // Portfolio error
  portfolioError: http.get(`${API_BASE}/portfolio`, async () => {
    await delay(100);
    return new HttpResponse(
      JSON.stringify({ message: 'Failed to fetch portfolio', code: '500' }),
      { status: 500, statusText: 'Internal Server Error' }
    );
  })
};

// Race condition simulation handlers
export const raceConditionHandlers = {
  // First request slow, second request fast
  slowThenFast: (() => {
    let callCount = 0;
    return http.get(`${API_BASE}/assets`, async () => {
      callCount++;
      if (callCount === 1) {
        await delay(2000); // First call is slow
      } else {
        await delay(100); // Subsequent calls are fast
      }
      return HttpResponse.json(mockCryptoAssets);
    });
  })(),

  // Varying response times
  variableLatency: http.get(`${API_BASE}/assets`, async () => {
    const randomDelay = Math.random() * 1000 + 100;
    await delay(randomDelay);
    return HttpResponse.json(mockCryptoAssets);
  })
};

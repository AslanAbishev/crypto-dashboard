// Cryptocurrency data models

export interface CryptoAsset {
  id: string;
  symbol: string;
  name: string;
  price: number;
  priceChange24h: number;
  priceChangePercentage24h: number;
  marketCap: number;
  volume24h: number;
  circulatingSupply: number;
  sparkline: number[];
  lastUpdated: Date;
}

export interface CryptoPrice {
  id: string;
  price: number;
  timestamp: Date;
}

export interface PriceUpdate {
  id: string;
  price: number;
  previousPrice: number;
  change: number;
  changePercentage: number;
  timestamp: Date;
}

export interface NewsItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: Date;
  sentiment: 'positive' | 'negative' | 'neutral';
  relatedAssets: string[];
}

export interface PortfolioHolding {
  assetId: string;
  symbol: string;
  name: string;
  quantity: number;
  averageBuyPrice: number;
  currentPrice: number;
  totalValue: number;
  profitLoss: number;
  profitLossPercentage: number;
}

export interface Portfolio {
  holdings: PortfolioHolding[];
  totalValue: number;
  totalProfitLoss: number;
  totalProfitLossPercentage: number;
}

export interface MarketStats {
  totalMarketCap: number;
  total24hVolume: number;
  btcDominance: number;
  activeAssets: number;
  lastUpdated: Date;
}

export interface SearchFilter {
  query: string;
  sortBy: 'price' | 'marketCap' | 'change24h' | 'volume';
  sortOrder: 'asc' | 'desc';
  minPrice?: number;
  maxPrice?: number;
  showFavorites: boolean;
}

export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface ApiError {
  message: string;
  code: string;
  timestamp: Date;
  retryCount: number;
}

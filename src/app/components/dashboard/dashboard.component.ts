import {
  Component,
  ChangeDetectionStrategy,
  computed,
  signal,
  OnInit,
  PLATFORM_ID,
  Inject,
  inject
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { CryptoStore } from '../../store/crypto.store';
import { CryptoCardComponent } from '../crypto-card/crypto-card.component';
import { SearchFilterComponent } from '../search-filter/search-filter.component';
import { NewsFeedComponent } from '../news-feed/news-feed.component';
import { PortfolioComponent } from '../portfolio/portfolio.component';
import { MarketStatsComponent } from './market-stats.component';
import { SearchFilter, PriceUpdate } from '../../models/crypto.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    CryptoCardComponent,
    SearchFilterComponent,
    NewsFeedComponent,
    PortfolioComponent,
    MarketStatsComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dashboard">
      <header class="dashboard-header">
        <div class="header-content">
          <h1 class="title">Crypto Dashboard</h1>
          <p class="subtitle">Real-time cryptocurrency monitoring</p>
        </div>
        <div class="header-status">
          @if (store.isLoading()) {
            <span class="status-indicator loading">
              <span class="pulse"></span>
              Loading...
            </span>
          } @else {
            <span class="status-indicator live">
              <span class="pulse"></span>
              Live
            </span>
          }
          <button class="refresh-btn" (click)="onRefresh()" [disabled]="store.isLoading()">
            🔄 Refresh
          </button>
        </div>
      </header>

      <!-- Market Stats -->
      <app-market-stats
        [stats]="store.marketStats()"
        [loadingState]="store.statsLoadingState()"
      />

      <!-- Top Movers Section -->
      <section class="top-movers">
        <div class="movers-section">
          <h3 class="section-title gainers">📈 Top Gainers</h3>
          <div class="movers-list">
            @for (asset of store.topGainers(); track asset.id) {
              <div class="mover-item positive">
                <span class="symbol">{{ asset.symbol }}</span>
                <span class="change">+{{ asset.priceChangePercentage24h | number:'1.2-2' }}%</span>
              </div>
            }
          </div>
        </div>
        <div class="movers-section">
          <h3 class="section-title losers">📉 Top Losers</h3>
          <div class="movers-list">
            @for (asset of store.topLosers(); track asset.id) {
              <div class="mover-item negative">
                <span class="symbol">{{ asset.symbol }}</span>
                <span class="change">{{ asset.priceChangePercentage24h | number:'1.2-2' }}%</span>
              </div>
            }
          </div>
        </div>
      </section>

      <div class="dashboard-content">
        <!-- Main Content -->
        <div class="main-section">
          <!-- Search and Filter -->
          <app-search-filter
            [currentFilter]="store.searchFilter()"
            (searchChange)="onSearch($event)"
            (filterChange)="onFilterChange($event)"
          />

          <!-- Error Banner -->
          @if (store.assetsError()) {
            <div class="error-banner">
              <span class="error-icon">⚠️</span>
              <span class="error-message">{{ store.assetsError()!.message }}</span>
              <button class="retry-btn" (click)="store.retryLoadAssets()">
                Retry
              </button>
              <button class="dismiss-btn" (click)="store.clearErrors()">
                ×
              </button>
            </div>
          }

          <!-- Assets Grid -->
          <div class="assets-section">
            @if (store.assetsLoadingState() === 'loading' && store.filteredAssets().length === 0) {
              <div class="loading-grid">
                @for (i of [1, 2, 3, 4, 5, 6]; track i) {
                  <div class="skeleton-card"></div>
                }
              </div>
            } @else {
              <div class="assets-grid">
                @for (asset of store.filteredAssets(); track asset.id) {
                  <app-crypto-card
                    [asset]="asset"
                    [isSelected]="store.selectedAssetId() === asset.id"
                    [isFavorite]="store.favorites().includes(asset.id)"
                    [latestUpdate]="getLatestUpdate(asset.id)"
                    (select)="onSelectAsset($event)"
                    (toggleFavorite)="onToggleFavorite($event)"
                  />
                } @empty {
                  <div class="empty-state">
                    <span class="empty-icon">🔍</span>
                    <p>No cryptocurrencies found matching your criteria</p>
                    <button class="clear-filters-btn" (click)="onClearFilters()">
                      Clear Filters
                    </button>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- Sidebar -->
        <aside class="sidebar">
          <!-- Portfolio -->
          <app-portfolio
            [portfolio]="store.portfolioWithCurrentPrices()"
            [loadingState]="store.portfolioLoadingState()"
            (retry)="onRefresh()"
            (trade)="onTrade($event)"
          />

          <!-- News Feed -->
          <app-news-feed
            [news]="store.news()"
            [loadingState]="store.newsLoadingState()"
          />
        </aside>
      </div>

      <!-- Order Status -->
      @if (store.orderLoadingState() === 'loading') {
        <div class="order-overlay">
          <div class="order-status">
            <div class="spinner"></div>
            <p>Processing order...</p>
          </div>
        </div>
      }

      @if (store.orderError()) {
        <div class="toast error">
          <span>Order failed: {{ store.orderError()!.message }}</span>
          <button (click)="store.clearErrors()">×</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard {
      min-height: 100vh;
      background: #0f172a;
      color: #f8fafc;
      padding: 24px;
      contain: layout style;
    }

    .dashboard-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding-bottom: 24px;
      border-bottom: 1px solid #1e293b;
    }

    .header-content .title {
      font-size: 2rem;
      font-weight: 700;
      margin: 0;
      background: linear-gradient(135deg, #3b82f6, #8b5cf6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .header-content .subtitle {
      margin: 4px 0 0;
      color: #64748b;
      font-size: 0.875rem;
    }

    .header-status {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .status-indicator {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: #1e293b;
      border-radius: 20px;
      font-size: 0.875rem;
    }

    .status-indicator.live .pulse {
      width: 8px;
      height: 8px;
      background: #10b981;
      border-radius: 50%;
      animation: pulse 2s infinite;
    }

    .status-indicator.loading .pulse {
      width: 8px;
      height: 8px;
      background: #f59e0b;
      border-radius: 50%;
      animation: pulse 1s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    .refresh-btn {
      padding: 8px 16px;
      background: #3b82f6;
      border: none;
      border-radius: 8px;
      color: white;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .refresh-btn:hover:not(:disabled) {
      background: #2563eb;
    }

    .refresh-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .top-movers {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 24px;
    }

    .movers-section {
      background: #1e293b;
      border-radius: 12px;
      padding: 16px;
    }

    .section-title {
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 12px 0;
    }

    .movers-list {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .mover-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      background: #0f172a;
      border-radius: 6px;
      font-size: 0.875rem;
    }

    .mover-item .symbol {
      font-weight: 600;
    }

    .mover-item.positive .change {
      color: #10b981;
    }

    .mover-item.negative .change {
      color: #ef4444;
    }

    .dashboard-content {
      display: grid;
      grid-template-columns: 1fr 380px;
      gap: 24px;
    }

    .main-section {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .error-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 8px;
    }

    .error-banner .error-icon {
      font-size: 1.25rem;
    }

    .error-banner .error-message {
      flex: 1;
      color: #fca5a5;
    }

    .error-banner .retry-btn {
      padding: 6px 12px;
      background: #ef4444;
      border: none;
      border-radius: 4px;
      color: white;
      font-size: 0.75rem;
      cursor: pointer;
    }

    .error-banner .dismiss-btn {
      background: none;
      border: none;
      color: #94a3b8;
      font-size: 1.25rem;
      cursor: pointer;
      padding: 4px;
    }

    .loading-grid, .assets-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 16px;
      contain: layout;
      content-visibility: auto;
      contain-intrinsic-size: 0 500px;
    }

    .skeleton-card {
      height: 200px;
      background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 12px;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .empty-state {
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 60px 20px;
      text-align: center;
    }

    .empty-icon {
      font-size: 3rem;
      margin-bottom: 16px;
    }

    .empty-state p {
      color: #64748b;
      margin: 0 0 20px 0;
    }

    .clear-filters-btn {
      padding: 10px 24px;
      background: #334155;
      border: none;
      border-radius: 8px;
      color: #f8fafc;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.2s;
    }

    .clear-filters-btn:hover {
      background: #475569;
    }

    .sidebar {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .order-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .order-status {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      padding: 32px;
      background: #1e293b;
      border-radius: 12px;
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid #334155;
      border-top-color: #3b82f6;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 8px;
      z-index: 1001;
      animation: slideIn 0.3s ease;
    }

    .toast.error {
      background: #dc2626;
      color: white;
    }

    .toast button {
      background: none;
      border: none;
      color: white;
      font-size: 1.25rem;
      cursor: pointer;
      padding: 4px;
    }

    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    @media (max-width: 1200px) {
      .dashboard-content {
        grid-template-columns: 1fr;
      }

      .sidebar {
        flex-direction: row;
        flex-wrap: wrap;
      }

      .sidebar > * {
        flex: 1;
        min-width: 300px;
      }
    }

    @media (max-width: 768px) {
      .dashboard {
        padding: 16px;
      }

      .dashboard-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 16px;
      }

      .top-movers {
        grid-template-columns: 1fr;
      }

      .sidebar {
        flex-direction: column;
      }
    }
  `]
})
export class DashboardComponent implements OnInit {
  readonly store = inject(CryptoStore);
  private readonly platformId = inject(PLATFORM_ID);

  ngOnInit(): void {
    // Only load data in browser environment
    if (isPlatformBrowser(this.platformId)) {
      this.store.loadAllData();
      this.store.subscribeToPriceUpdates();
    }
  }

  // Get the latest price update for a specific asset
  getLatestUpdate(assetId: string): PriceUpdate | null {
    const updates = this.store.recentPriceUpdates();
    return updates.get(assetId) || null;
  }

  onSearch(query: string): void {
    this.store.search(query);
  }

  onFilterChange(filter: Partial<SearchFilter>): void {
    this.store.updateSearchFilter(filter);
  }

  onSelectAsset(assetId: string): void {
    this.store.selectAsset(
      this.store.selectedAssetId() === assetId ? null : assetId
    );
  }

  onToggleFavorite(assetId: string): void {
    this.store.toggleFavorite(assetId);
  }

  onRefresh(): void {
    this.store.loadAllData();
  }

  onClearFilters(): void {
    this.store.updateSearchFilter({
      query: '',
      sortBy: 'marketCap',
      sortOrder: 'desc',
      minPrice: undefined,
      maxPrice: undefined,
      showFavorites: false
    });
    this.store.search('');
  }

  onTrade(event: { assetId: string; type: 'buy' | 'sell' }): void {
    // Using exhaustMap in the store - new trades are ignored while processing
    this.store.submitOrder({
      assetId: event.assetId,
      type: event.type,
      quantity: 1 // Default quantity for demo
    });
  }
}

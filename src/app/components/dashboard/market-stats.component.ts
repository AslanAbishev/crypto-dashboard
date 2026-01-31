import {
  Component,
  ChangeDetectionStrategy,
  input
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { MarketStats, LoadingState } from '../../models/crypto.model';

@Component({
  selector: 'app-market-stats',
  standalone: true,
  imports: [CommonModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="market-stats">
      @if (loadingState() === 'loading') {
        <div class="stats-grid loading">
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="stat-card skeleton"></div>
          }
        </div>
      } @else if (stats()) {
        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-icon">💰</span>
            <div class="stat-content">
              <span class="stat-label">Total Market Cap</span>
              <span class="stat-value">{{ formatLargeNumber(stats()!.totalMarketCap) }}</span>
            </div>
          </div>

          <div class="stat-card">
            <span class="stat-icon">📊</span>
            <div class="stat-content">
              <span class="stat-label">24h Volume</span>
              <span class="stat-value">{{ formatLargeNumber(stats()!.total24hVolume) }}</span>
            </div>
          </div>

          <div class="stat-card">
            <span class="stat-icon">₿</span>
            <div class="stat-content">
              <span class="stat-label">BTC Dominance</span>
              <span class="stat-value">{{ stats()!.btcDominance | number:'1.1-1' }}%</span>
            </div>
          </div>

          <div class="stat-card">
            <span class="stat-icon">🪙</span>
            <div class="stat-content">
              <span class="stat-label">Active Assets</span>
              <span class="stat-value">{{ stats()!.activeAssets }}</span>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .market-stats {
      margin-bottom: 24px;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
    }

    .stat-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px;
      background: #1e293b;
      border-radius: 12px;
      transition: transform 0.2s;
    }

    .stat-card:hover {
      transform: translateY(-2px);
    }

    .stat-card.skeleton {
      height: 72px;
      background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .stat-icon {
      font-size: 1.5rem;
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #334155;
      border-radius: 8px;
    }

    .stat-content {
      display: flex;
      flex-direction: column;
    }

    .stat-label {
      font-size: 0.75rem;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .stat-value {
      font-size: 1.25rem;
      font-weight: 600;
      color: #f8fafc;
    }
  `]
})
export class MarketStatsComponent {
  stats = input<MarketStats | null>(null);
  loadingState = input<LoadingState>('idle');

  formatLargeNumber(value: number): string {
    if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
    if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
    if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    return `$${value.toFixed(2)}`;
  }
}

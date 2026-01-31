import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  computed
} from '@angular/core';
import { CommonModule, DecimalPipe, CurrencyPipe } from '@angular/common';
import { CryptoAsset, PriceUpdate } from '../../models/crypto.model';

@Component({
  selector: 'app-crypto-card',
  standalone: true,
  imports: [CommonModule, DecimalPipe, CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="crypto-card"
      [class.selected]="isSelected()"
      [class.price-up]="priceDirection() === 'up'"
      [class.price-down]="priceDirection() === 'down'"
      (click)="onSelect()"
    >
      <div class="card-header">
        <div class="asset-info">
          <span class="symbol">{{ asset().symbol }}</span>
          <span class="name">{{ asset().name }}</span>
        </div>
        <button
          class="favorite-btn"
          [class.active]="isFavorite()"
          (click)="onToggleFavorite($event)"
          title="Toggle favorite"
        >
          {{ isFavorite() ? '★' : '☆' }}
        </button>
      </div>

      <div class="price-section">
        <span class="price">{{ asset().price | currency:'USD':'symbol':'1.2-6' }}</span>
        <div class="change" [class.positive]="asset().priceChangePercentage24h >= 0">
          <span class="arrow">{{ asset().priceChangePercentage24h >= 0 ? '▲' : '▼' }}</span>
          <span>{{ asset().priceChangePercentage24h | number:'1.2-2' }}%</span>
        </div>
      </div>

      <div class="sparkline">
        <svg viewBox="0 0 100 30" preserveAspectRatio="none">
          <polyline
            [attr.points]="sparklinePoints()"
            fill="none"
            [attr.stroke]="asset().priceChangePercentage24h >= 0 ? '#10b981' : '#ef4444'"
            stroke-width="1.5"
          />
        </svg>
      </div>

      <div class="stats">
        <div class="stat">
          <span class="label">Market Cap</span>
          <span class="value">{{ formatLargeNumber(asset().marketCap) }}</span>
        </div>
        <div class="stat">
          <span class="label">24h Volume</span>
          <span class="value">{{ formatLargeNumber(asset().volume24h) }}</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .crypto-card {
      background: #1e293b;
      border-radius: 12px;
      padding: 16px;
      cursor: pointer;
      transition: all 0.2s ease;
      border: 2px solid transparent;
    }

    .crypto-card:hover {
      background: #334155;
      transform: translateY(-2px);
    }

    .crypto-card.selected {
      border-color: #3b82f6;
    }

    .crypto-card.price-up {
      animation: flashGreen 0.3s ease;
    }

    .crypto-card.price-down {
      animation: flashRed 0.3s ease;
    }

    @keyframes flashGreen {
      0%, 100% { background: #1e293b; }
      50% { background: rgba(16, 185, 129, 0.2); }
    }

    @keyframes flashRed {
      0%, 100% { background: #1e293b; }
      50% { background: rgba(239, 68, 68, 0.2); }
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }

    .asset-info {
      display: flex;
      flex-direction: column;
    }

    .symbol {
      font-size: 1.25rem;
      font-weight: 700;
      color: #f8fafc;
    }

    .name {
      font-size: 0.875rem;
      color: #94a3b8;
    }

    .favorite-btn {
      background: none;
      border: none;
      font-size: 1.25rem;
      cursor: pointer;
      color: #64748b;
      transition: color 0.2s;
      padding: 4px;
    }

    .favorite-btn:hover {
      color: #fbbf24;
    }

    .favorite-btn.active {
      color: #fbbf24;
    }

    .price-section {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .price {
      font-size: 1.5rem;
      font-weight: 600;
      color: #f8fafc;
    }

    .change {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      border-radius: 6px;
      font-size: 0.875rem;
      font-weight: 500;
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }

    .change.positive {
      background: rgba(16, 185, 129, 0.1);
      color: #10b981;
    }

    .sparkline {
      height: 40px;
      margin-bottom: 12px;
    }

    .sparkline svg {
      width: 100%;
      height: 100%;
    }

    .stats {
      display: flex;
      justify-content: space-between;
    }

    .stat {
      display: flex;
      flex-direction: column;
    }

    .stat .label {
      font-size: 0.75rem;
      color: #64748b;
      margin-bottom: 2px;
    }

    .stat .value {
      font-size: 0.875rem;
      color: #cbd5e1;
      font-weight: 500;
    }
  `]
})
export class CryptoCardComponent {
  // Signal inputs (modern Angular approach)
  asset = input.required<CryptoAsset>();
  isSelected = input<boolean>(false);
  isFavorite = input<boolean>(false);
  latestUpdate = input<PriceUpdate | null>(null);

  // Outputs
  select = output<string>();
  toggleFavorite = output<string>();

  // Computed sparkline points
  sparklinePoints = computed(() => {
    const data = this.asset().sparkline;
    if (!data || data.length === 0) return '';

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    return data
      .map((value, index) => {
        const x = (index / (data.length - 1)) * 100;
        const y = 30 - ((value - min) / range) * 28;
        return `${x},${y}`;
      })
      .join(' ');
  });

  // Determine price direction for animation
  priceDirection = computed(() => {
    const update = this.latestUpdate();
    if (!update || update.id !== this.asset().id) return null;
    return update.change > 0 ? 'up' : update.change < 0 ? 'down' : null;
  });

  formatLargeNumber(value: number): string {
    if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
    if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
    if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
    return `$${value.toFixed(2)}`;
  }

  onSelect(): void {
    this.select.emit(this.asset().id);
  }

  onToggleFavorite(event: Event): void {
    event.stopPropagation();
    this.toggleFavorite.emit(this.asset().id);
  }
}

import {
  Component,
  ChangeDetectionStrategy,
  input,
  output
} from '@angular/core';
import { CommonModule, DecimalPipe, CurrencyPipe } from '@angular/common';
import { Portfolio, LoadingState } from '../../models/crypto.model';

@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [CommonModule, DecimalPipe, CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="portfolio">
      <h3 class="section-title">Your Portfolio</h3>

      @if (loadingState() === 'loading') {
        <div class="loading-state">
          <div class="skeleton-summary"></div>
          <div class="skeleton-holdings">
            @for (i of [1, 2, 3]; track i) {
              <div class="skeleton-holding"></div>
            }
          </div>
        </div>
      } @else if (loadingState() === 'error') {
        <div class="error-state">
          <span class="error-icon">⚠️</span>
          <p>Failed to load portfolio</p>
          <button class="retry-btn" (click)="retry.emit()">Retry</button>
        </div>
      } @else if (portfolio()) {
        <div class="portfolio-summary">
          <div class="total-value">
            <span class="label">Total Value</span>
            <span class="value">{{ portfolio()!.totalValue | currency:'USD':'symbol':'1.2-2' }}</span>
          </div>
          <div class="profit-loss" [class.positive]="portfolio()!.totalProfitLoss >= 0">
            <span class="label">P&L</span>
            <div class="value-row">
              <span class="value">
                {{ portfolio()!.totalProfitLoss >= 0 ? '+' : '' }}{{ portfolio()!.totalProfitLoss | currency:'USD':'symbol':'1.2-2' }}
              </span>
              <span class="percentage">
                ({{ portfolio()!.totalProfitLoss >= 0 ? '+' : '' }}{{ portfolio()!.totalProfitLossPercentage | number:'1.2-2' }}%)
              </span>
            </div>
          </div>
        </div>

        <div class="holdings-list">
          @for (holding of portfolio()!.holdings; track holding.assetId) {
            <div class="holding-item">
              <div class="holding-info">
                <span class="symbol">{{ holding.symbol }}</span>
                <span class="name">{{ holding.name }}</span>
              </div>
              <div class="holding-quantity">
                <span class="qty">{{ holding.quantity | number:'1.2-6' }}</span>
                <span class="price">@ {{ holding.currentPrice | currency:'USD':'symbol':'1.2-2' }}</span>
              </div>
              <div class="holding-value">
                <span class="total">{{ holding.totalValue | currency:'USD':'symbol':'1.2-2' }}</span>
                <span class="pnl" [class.positive]="holding.profitLoss >= 0">
                  {{ holding.profitLoss >= 0 ? '+' : '' }}{{ holding.profitLossPercentage | number:'1.2-2' }}%
                </span>
              </div>
              <div class="holding-actions">
                <button class="action-btn buy" (click)="onTrade(holding.assetId, 'buy')">Buy</button>
                <button class="action-btn sell" (click)="onTrade(holding.assetId, 'sell')">Sell</button>
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="empty-state">
          <p>No holdings yet</p>
          <button class="start-btn">Start Trading</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .portfolio {
      background: #1e293b;
      border-radius: 12px;
      padding: 20px;
    }

    .section-title {
      font-size: 1.125rem;
      font-weight: 600;
      color: #f8fafc;
      margin: 0 0 16px 0;
      padding-bottom: 12px;
      border-bottom: 1px solid #334155;
    }

    .loading-state {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .skeleton-summary {
      height: 80px;
      background: linear-gradient(90deg, #334155 25%, #475569 50%, #334155 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 8px;
    }

    .skeleton-holdings {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .skeleton-holding {
      height: 60px;
      background: linear-gradient(90deg, #334155 25%, #475569 50%, #334155 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 8px;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .error-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px 20px;
      text-align: center;
    }

    .error-icon {
      font-size: 2rem;
      margin-bottom: 12px;
    }

    .error-state p {
      color: #94a3b8;
      margin: 0 0 16px 0;
    }

    .retry-btn {
      padding: 8px 20px;
      background: #3b82f6;
      border: none;
      border-radius: 6px;
      color: white;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.2s;
    }

    .retry-btn:hover {
      background: #2563eb;
    }

    .portfolio-summary {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      padding: 16px;
      background: #0f172a;
      border-radius: 8px;
      margin-bottom: 20px;
    }

    .total-value, .profit-loss {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .label {
      font-size: 0.75rem;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .value {
      font-size: 1.25rem;
      font-weight: 600;
      color: #f8fafc;
    }

    .profit-loss .value-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
    }

    .profit-loss.positive .value,
    .profit-loss.positive .percentage {
      color: #10b981;
    }

    .profit-loss:not(.positive) .value,
    .profit-loss:not(.positive) .percentage {
      color: #ef4444;
    }

    .percentage {
      font-size: 0.875rem;
      font-weight: 500;
    }

    .holdings-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .holding-item {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr auto;
      gap: 16px;
      align-items: center;
      padding: 12px;
      background: #0f172a;
      border-radius: 8px;
      transition: background 0.2s;
    }

    .holding-item:hover {
      background: #1e293b;
    }

    .holding-info {
      display: flex;
      flex-direction: column;
    }

    .holding-info .symbol {
      font-weight: 600;
      color: #f8fafc;
    }

    .holding-info .name {
      font-size: 0.75rem;
      color: #64748b;
    }

    .holding-quantity {
      display: flex;
      flex-direction: column;
    }

    .holding-quantity .qty {
      color: #f8fafc;
    }

    .holding-quantity .price {
      font-size: 0.75rem;
      color: #64748b;
    }

    .holding-value {
      display: flex;
      flex-direction: column;
      text-align: right;
    }

    .holding-value .total {
      font-weight: 600;
      color: #f8fafc;
    }

    .holding-value .pnl {
      font-size: 0.75rem;
      color: #ef4444;
    }

    .holding-value .pnl.positive {
      color: #10b981;
    }

    .holding-actions {
      display: flex;
      gap: 8px;
    }

    .action-btn {
      padding: 6px 12px;
      border: none;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .action-btn.buy {
      background: rgba(16, 185, 129, 0.1);
      color: #10b981;
    }

    .action-btn.buy:hover {
      background: rgba(16, 185, 129, 0.2);
    }

    .action-btn.sell {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }

    .action-btn.sell:hover {
      background: rgba(239, 68, 68, 0.2);
    }

    .empty-state {
      text-align: center;
      padding: 40px 20px;
    }

    .empty-state p {
      color: #64748b;
      margin: 0 0 16px 0;
    }

    .start-btn {
      padding: 10px 24px;
      background: #3b82f6;
      border: none;
      border-radius: 6px;
      color: white;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.2s;
    }

    .start-btn:hover {
      background: #2563eb;
    }
  `]
})
export class PortfolioComponent {
  portfolio = input<Portfolio | null>(null);
  loadingState = input<LoadingState>('idle');

  retry = output<void>();
  trade = output<{ assetId: string; type: 'buy' | 'sell' }>();

  onTrade(assetId: string, type: 'buy' | 'sell'): void {
    this.trade.emit({ assetId, type });
  }
}

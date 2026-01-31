import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
  PLATFORM_ID,
  inject
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { NewsItem, LoadingState } from '../../models/crypto.model';

@Component({
  selector: 'app-news-feed',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="news-feed">
      <h3 class="section-title">Latest News</h3>

      @if (loadingState() === 'loading') {
        <div class="loading-state">
          @for (i of [1, 2, 3]; track i) {
            <div class="skeleton-news">
              <div class="skeleton-line title"></div>
              <div class="skeleton-line meta"></div>
            </div>
          }
        </div>
      } @else if (loadingState() === 'error') {
        <div class="error-state">
          <span class="error-icon">⚠️</span>
          <p>Failed to load news</p>
          <button class="retry-btn" (click)="onRetry()">Retry</button>
        </div>
      } @else {
        <div class="news-list">
          @for (item of news(); track item.id) {
            <article class="news-item" [class]="item.sentiment">
              <div class="sentiment-indicator" [title]="item.sentiment">
                {{ getSentimentIcon(item.sentiment) }}
              </div>
              <div class="news-content">
                <h4 class="news-title">{{ item.title }}</h4>
                <div class="news-meta">
                  <span class="source">{{ item.source }}</span>
                  <span class="separator">•</span>
                  <span class="time">{{ getTimeAgo(item.publishedAt) }}</span>
                </div>
                <div class="related-assets">
                  @for (asset of item.relatedAssets; track asset) {
                    <span class="asset-tag">{{ asset }}</span>
                  }
                </div>
              </div>
            </article>
          } @empty {
            <div class="empty-state">
              <p>No news available</p>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .news-feed {
      background: #1e293b;
      border-radius: 12px;
      padding: 20px;
      height: 100%;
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

    .skeleton-news {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .skeleton-line {
      background: linear-gradient(90deg, #334155 25%, #475569 50%, #334155 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      border-radius: 4px;
    }

    .skeleton-line.title {
      height: 20px;
      width: 100%;
    }

    .skeleton-line.meta {
      height: 14px;
      width: 60%;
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

    .news-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-height: 400px;
      overflow-y: auto;
    }

    .news-item {
      display: flex;
      gap: 12px;
      padding: 12px;
      background: #0f172a;
      border-radius: 8px;
      border-left: 3px solid #64748b;
      transition: transform 0.2s;
    }

    .news-item:hover {
      transform: translateX(4px);
    }

    .news-item.positive {
      border-left-color: #10b981;
    }

    .news-item.negative {
      border-left-color: #ef4444;
    }

    .news-item.neutral {
      border-left-color: #64748b;
    }

    .sentiment-indicator {
      font-size: 1.25rem;
      flex-shrink: 0;
    }

    .news-content {
      flex: 1;
      min-width: 0;
    }

    .news-title {
      font-size: 0.875rem;
      font-weight: 500;
      color: #f8fafc;
      margin: 0 0 8px 0;
      line-height: 1.4;
    }

    .news-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.75rem;
      color: #64748b;
      margin-bottom: 8px;
    }

    .separator {
      color: #475569;
    }

    .related-assets {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .asset-tag {
      padding: 2px 8px;
      background: #334155;
      border-radius: 4px;
      font-size: 0.7rem;
      color: #94a3b8;
      text-transform: uppercase;
    }

    .empty-state {
      text-align: center;
      padding: 40px 20px;
      color: #64748b;
    }
  `]
})
export class NewsFeedComponent {
  news = input.required<NewsItem[]>();
  loadingState = input<LoadingState>('idle');
  private readonly platformId = inject(PLATFORM_ID);
  
  // Fixed timestamp for SSR to prevent hydration mismatch
  private readonly SSR_TIMESTAMP = new Date('2024-01-15T12:00:00Z');

  getSentimentIcon(sentiment: 'positive' | 'negative' | 'neutral'): string {
    switch (sentiment) {
      case 'positive': return '📈';
      case 'negative': return '📉';
      default: return '📊';
    }
  }

  getTimeAgo(date: Date): string {
    // Use fixed timestamp on server, real time on client to prevent hydration mismatch
    const now = isPlatformBrowser(this.platformId) ? new Date() : this.SSR_TIMESTAMP;
    const diffMs = now.getTime() - new Date(date).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  }

  onRetry(): void {
    // Will be handled by parent component
  }
}

import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  OnInit,
  OnDestroy,
  inject,
  DestroyRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { SearchFilter } from '../../models/crypto.model';

@Component({
  selector: 'app-search-filter',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-filter">
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input
          type="text"
          [formControl]="searchControl"
          placeholder="Search cryptocurrencies..."
          class="search-input"
        />
        @if (searchControl.value) {
          <button class="clear-btn" (click)="clearSearch()">×</button>
        }
      </div>

      <div class="filter-controls">
        <div class="filter-group">
          <label>Sort by</label>
          <select [formControl]="sortByControl">
            <option value="marketCap">Market Cap</option>
            <option value="price">Price</option>
            <option value="change24h">24h Change</option>
            <option value="volume">Volume</option>
          </select>
        </div>

        <div class="filter-group">
          <label>Order</label>
          <select [formControl]="sortOrderControl">
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>

        <button
          class="favorites-toggle"
          [class.active]="showFavoritesControl.value"
          (click)="toggleFavorites()"
        >
          {{ showFavoritesControl.value ? '★ Favorites' : '☆ All' }}
        </button>
      </div>

      <div class="price-range">
        <div class="range-input">
          <label>Min Price</label>
          <input
            type="number"
            [formControl]="minPriceControl"
            placeholder="0"
            min="0"
          />
        </div>
        <span class="range-separator">-</span>
        <div class="range-input">
          <label>Max Price</label>
          <input
            type="number"
            [formControl]="maxPriceControl"
            placeholder="∞"
            min="0"
          />
        </div>
        @if (minPriceControl.value || maxPriceControl.value) {
          <button class="clear-range-btn" (click)="clearPriceRange()">
            Clear Range
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .search-filter {
      background: #1e293b;
      border-radius: 12px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .search-box {
      position: relative;
      display: flex;
      align-items: center;
    }

    .search-icon {
      position: absolute;
      left: 12px;
      font-size: 1rem;
    }

    .search-input {
      width: 100%;
      padding: 12px 40px;
      border: 2px solid #334155;
      border-radius: 8px;
      background: #0f172a;
      color: #f8fafc;
      font-size: 1rem;
      transition: border-color 0.2s;
    }

    .search-input:focus {
      outline: none;
      border-color: #3b82f6;
    }

    .search-input::placeholder {
      color: #64748b;
    }

    .clear-btn {
      position: absolute;
      right: 12px;
      background: none;
      border: none;
      color: #64748b;
      font-size: 1.25rem;
      cursor: pointer;
      padding: 4px 8px;
    }

    .clear-btn:hover {
      color: #f8fafc;
    }

    .filter-controls {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      align-items: flex-end;
    }

    .filter-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .filter-group label {
      font-size: 0.75rem;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .filter-group select {
      padding: 8px 12px;
      border: 2px solid #334155;
      border-radius: 6px;
      background: #0f172a;
      color: #f8fafc;
      font-size: 0.875rem;
      cursor: pointer;
      min-width: 140px;
    }

    .filter-group select:focus {
      outline: none;
      border-color: #3b82f6;
    }

    .favorites-toggle {
      padding: 8px 16px;
      border: 2px solid #334155;
      border-radius: 6px;
      background: #0f172a;
      color: #64748b;
      font-size: 0.875rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .favorites-toggle:hover {
      border-color: #fbbf24;
      color: #fbbf24;
    }

    .favorites-toggle.active {
      border-color: #fbbf24;
      background: rgba(251, 191, 36, 0.1);
      color: #fbbf24;
    }

    .price-range {
      display: flex;
      gap: 12px;
      align-items: flex-end;
      flex-wrap: wrap;
    }

    .range-input {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .range-input label {
      font-size: 0.75rem;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .range-input input {
      width: 120px;
      padding: 8px 12px;
      border: 2px solid #334155;
      border-radius: 6px;
      background: #0f172a;
      color: #f8fafc;
      font-size: 0.875rem;
    }

    .range-input input:focus {
      outline: none;
      border-color: #3b82f6;
    }

    .range-separator {
      color: #64748b;
      font-size: 1.25rem;
      padding-bottom: 8px;
    }

    .clear-range-btn {
      padding: 8px 12px;
      border: none;
      border-radius: 6px;
      background: #334155;
      color: #94a3b8;
      font-size: 0.75rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .clear-range-btn:hover {
      background: #475569;
      color: #f8fafc;
    }
  `]
})
export class SearchFilterComponent implements OnInit {
  private destroyRef = inject(DestroyRef);

  // Inputs
  currentFilter = input<SearchFilter>();

  // Outputs
  searchChange = output<string>();
  filterChange = output<Partial<SearchFilter>>();

  // Form controls
  searchControl = new FormControl('');
  sortByControl = new FormControl<'price' | 'marketCap' | 'change24h' | 'volume'>('marketCap');
  sortOrderControl = new FormControl<'asc' | 'desc'>('desc');
  showFavoritesControl = new FormControl(false);
  minPriceControl = new FormControl<number | null>(null);
  maxPriceControl = new FormControl<number | null>(null);

  ngOnInit(): void {
    // Debounced search - emits only after user stops typing
    this.searchControl.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(value => {
      this.searchChange.emit(value || '');
    });

    // Sort by changes
    this.sortByControl.valueChanges.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(sortBy => {
      if (sortBy) {
        this.filterChange.emit({ sortBy });
      }
    });

    // Sort order changes
    this.sortOrderControl.valueChanges.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(sortOrder => {
      if (sortOrder) {
        this.filterChange.emit({ sortOrder });
      }
    });

    // Price range changes (debounced)
    this.minPriceControl.valueChanges.pipe(
      debounceTime(500),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(minPrice => {
      this.filterChange.emit({ minPrice: minPrice ?? undefined });
    });

    this.maxPriceControl.valueChanges.pipe(
      debounceTime(500),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(maxPrice => {
      this.filterChange.emit({ maxPrice: maxPrice ?? undefined });
    });
  }

  clearSearch(): void {
    this.searchControl.setValue('');
  }

  toggleFavorites(): void {
    const newValue = !this.showFavoritesControl.value;
    this.showFavoritesControl.setValue(newValue);
    this.filterChange.emit({ showFavorites: newValue });
  }

  clearPriceRange(): void {
    this.minPriceControl.setValue(null);
    this.maxPriceControl.setValue(null);
  }
}

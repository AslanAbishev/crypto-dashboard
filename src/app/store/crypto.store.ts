import { computed, inject, Injector, runInInjectionContext } from '@angular/core';
import {
  signalStore,
  withState,
  withComputed,
  withMethods,
  patchState
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import {
  switchMap,
  exhaustMap,
  concatMap,
  tap,
  catchError,
  pipe,
  withLatestFrom,
  combineLatest,
  map,
  debounceTime,
  distinctUntilChanged,
  filter,
  takeUntil,
  startWith
} from 'rxjs';
import { of, forkJoin, Subject } from 'rxjs';
import {
  CryptoAsset,
  PriceUpdate,
  NewsItem,
  MarketStats,
  Portfolio,
  PortfolioHolding,
  SearchFilter,
  LoadingState,
  ApiError
} from '../models/crypto.model';
import { CryptoApiService } from '../services/crypto-api.service';

// State interface
interface CryptoState {
  assets: CryptoAsset[];
  selectedAssetId: string | null;
  news: NewsItem[];
  marketStats: MarketStats | null;
  portfolio: Portfolio | null;
  favorites: string[];
  searchFilter: SearchFilter;
  priceUpdates: Map<string, PriceUpdate>;

  // Loading states
  assetsLoadingState: LoadingState;
  newsLoadingState: LoadingState;
  statsLoadingState: LoadingState;
  portfolioLoadingState: LoadingState;
  orderLoadingState: LoadingState;

  // Error states
  assetsError: ApiError | null;
  newsError: ApiError | null;
  statsError: ApiError | null;
  portfolioError: ApiError | null;
  orderError: ApiError | null;
}

// Initial state
const initialState: CryptoState = {
  assets: [],
  selectedAssetId: null,
  news: [],
  marketStats: null,
  portfolio: null,
  favorites: ['bitcoin', 'ethereum'],
  searchFilter: {
    query: '',
    sortBy: 'marketCap',
    sortOrder: 'desc',
    showFavorites: false
  },
  priceUpdates: new Map(),

  assetsLoadingState: 'idle',
  newsLoadingState: 'idle',
  statsLoadingState: 'idle',
  portfolioLoadingState: 'idle',
  orderLoadingState: 'idle',

  assetsError: null,
  newsError: null,
  statsError: null,
  portfolioError: null,
  orderError: null
};

export const CryptoStore = signalStore(
  { providedIn: 'root' },

  withState(initialState),

  withComputed((store) => ({
    // Filtered and sorted assets
    filteredAssets: computed(() => {
      let assets = [...store.assets()];
      const filter = store.searchFilter();

      // Apply search query
      if (filter.query) {
        const query = filter.query.toLowerCase();
        assets = assets.filter(
          a => a.name.toLowerCase().includes(query) ||
               a.symbol.toLowerCase().includes(query)
        );
      }

      // Apply favorites filter
      if (filter.showFavorites) {
        const favorites = store.favorites();
        assets = assets.filter(a => favorites.includes(a.id));
      }

      // Apply price range filter
      if (filter.minPrice !== undefined) {
        assets = assets.filter(a => a.price >= filter.minPrice!);
      }
      if (filter.maxPrice !== undefined) {
        assets = assets.filter(a => a.price <= filter.maxPrice!);
      }

      // Sort
      assets.sort((a, b) => {
        let comparison = 0;
        switch (filter.sortBy) {
          case 'price':
            comparison = a.price - b.price;
            break;
          case 'marketCap':
            comparison = a.marketCap - b.marketCap;
            break;
          case 'change24h':
            comparison = a.priceChangePercentage24h - b.priceChangePercentage24h;
            break;
          case 'volume':
            comparison = a.volume24h - b.volume24h;
            break;
        }
        return filter.sortOrder === 'asc' ? comparison : -comparison;
      });

      return assets;
    }),

    // Selected asset with latest data
    selectedAsset: computed(() => {
      const id = store.selectedAssetId();
      if (!id) return null;
      return store.assets().find(a => a.id === id) || null;
    }),

    // Top gainers
    topGainers: computed(() => {
      return [...store.assets()]
        .sort((a, b) => b.priceChangePercentage24h - a.priceChangePercentage24h)
        .slice(0, 3);
    }),

    // Top losers
    topLosers: computed(() => {
      return [...store.assets()]
        .sort((a, b) => a.priceChangePercentage24h - b.priceChangePercentage24h)
        .slice(0, 3);
    }),

    // Portfolio with calculated values
    portfolioWithCurrentPrices: computed(() => {
      const portfolio = store.portfolio();
      if (!portfolio) return null;

      const assets = store.assets();
      const updatedHoldings = portfolio.holdings.map(holding => {
        const currentAsset = assets.find(a => a.id === holding.assetId);
        const currentPrice = currentAsset?.price || holding.currentPrice;
        const totalValue = holding.quantity * currentPrice;
        const profitLoss = holding.quantity * (currentPrice - holding.averageBuyPrice);
        const profitLossPercentage = ((currentPrice - holding.averageBuyPrice) / holding.averageBuyPrice) * 100;

        return {
          ...holding,
          currentPrice,
          totalValue,
          profitLoss,
          profitLossPercentage
        };
      });

      const totalValue = updatedHoldings.reduce((sum, h) => sum + h.totalValue, 0);
      const totalCost = updatedHoldings.reduce((sum, h) => sum + (h.quantity * h.averageBuyPrice), 0);
      const totalProfitLoss = totalValue - totalCost;
      const totalProfitLossPercentage = (totalProfitLoss / totalCost) * 100;

      return {
        holdings: updatedHoldings,
        totalValue,
        totalProfitLoss,
        totalProfitLossPercentage
      };
    }),

    // Check if any data is loading
    isLoading: computed(() => {
      return store.assetsLoadingState() === 'loading' ||
             store.newsLoadingState() === 'loading' ||
             store.statsLoadingState() === 'loading' ||
             store.portfolioLoadingState() === 'loading';
    }),

    // Get recent price updates for animation
    recentPriceUpdates: computed(() => store.priceUpdates()),

    // Favorite assets
    favoriteAssets: computed(() => {
      const favorites = store.favorites();
      return store.assets().filter(a => favorites.includes(a.id));
    }),

    // News related to portfolio assets
    portfolioNews: computed(() => {
      const portfolio = store.portfolio();
      if (!portfolio) return store.news();

      const portfolioAssetIds = portfolio.holdings.map(h => h.assetId);
      return store.news().filter(
        n => n.relatedAssets.some(a => portfolioAssetIds.includes(a))
      );
    })
  })),

  withMethods((store) => {
    // Inject service and injector at method definition time (injection context available)
    const cryptoApi = inject(CryptoApiService);
    const injector = inject(Injector);
    const destroy$ = new Subject<void>();
    
    // Helper to get service safely in RxJS operators (outside injection context)
    const getCryptoApi = () => {
      try {
        // Try to get from current injection context first
        return inject(CryptoApiService);
      } catch {
        // If not in injection context, use the stored injector
        return injector.get(CryptoApiService);
      }
    };

    return {
      // Load all initial data using forkJoin (combination operator)
      loadAllData: rxMethod<void>(
        pipe(
          tap(() => {
            patchState(store, {
              assetsLoadingState: 'loading',
              newsLoadingState: 'loading',
              statsLoadingState: 'loading',
              portfolioLoadingState: 'loading',
              assetsError: null,
              newsError: null,
              statsError: null,
              portfolioError: null
            });
          }),
          switchMap(() => {
            const cryptoApi = getCryptoApi();
            // forkJoin - waits for all observables to complete
            return forkJoin({
              assets: cryptoApi.getAllAssets().pipe(
                catchError(error => {
                  patchState(store, {
                    assetsLoadingState: 'error',
                    assetsError: error
                  });
                  return of([]);
                })
              ),
              news: cryptoApi.getNewsFeed().pipe(
                catchError(error => {
                  patchState(store, {
                    newsLoadingState: 'error',
                    newsError: error
                  });
                  return of([]);
                })
              ),
              stats: cryptoApi.getMarketStats().pipe(
                catchError(error => {
                  patchState(store, {
                    statsLoadingState: 'error',
                    statsError: error
                  });
                  return of(null);
                })
              ),
              holdings: cryptoApi.getPortfolioHoldings().pipe(
                catchError(error => {
                  patchState(store, {
                    portfolioLoadingState: 'error',
                    portfolioError: error
                  });
                  return of([]);
                })
              )
            });
          }),
          tap(({ assets, news, stats, holdings }) => {
            const totalValue = holdings.reduce((sum, h) => sum + h.totalValue, 0);
            const totalCost = holdings.reduce((sum, h) => sum + (h.quantity * h.averageBuyPrice), 0);

            patchState(store, {
              assets,
              news,
              marketStats: stats,
              portfolio: holdings.length > 0 ? {
                holdings,
                totalValue,
                totalProfitLoss: totalValue - totalCost,
                totalProfitLossPercentage: ((totalValue - totalCost) / totalCost) * 100
              } : null,
              assetsLoadingState: store.assetsError() ? 'error' : 'success',
              newsLoadingState: store.newsError() ? 'error' : 'success',
              statsLoadingState: store.statsError() ? 'error' : 'success',
              portfolioLoadingState: store.portfolioError() ? 'error' : 'success'
            });
          })
        )
      ),

      // Search with switchMap (cancels previous requests)
      search: rxMethod<string>(
        pipe(
          debounceTime(300),
          distinctUntilChanged(),
          tap(query => patchState(store, {
            searchFilter: { ...store.searchFilter(), query },
            assetsLoadingState: 'loading'
          })),
          // switchMap cancels previous search if new query comes in
          switchMap(query =>
            query.length > 0
              ? cryptoApi.searchAssets(query).pipe(
                  catchError(error => {
                    patchState(store, { assetsError: error });
                    return of(store.assets());
                  })
                )
              : cryptoApi.getAllAssets()
          ),
          tap(assets => patchState(store, {
            assets,
            assetsLoadingState: 'success'
          }))
        )
      ),

      // Submit order with exhaustMap (ignores new requests while processing)
      submitOrder: rxMethod<{ assetId: string; type: 'buy' | 'sell'; quantity: number }>(
        pipe(
          tap(() => patchState(store, {
            orderLoadingState: 'loading',
            orderError: null
          })),
          // exhaustMap ignores new order requests while one is processing
          exhaustMap(({ assetId, type, quantity }) =>
            cryptoApi.submitOrder(assetId, type, quantity).pipe(
              // withLatestFrom - combine with current portfolio state
              withLatestFrom(of(store.portfolio())),
              tap(([result, currentPortfolio]) => {
                if (result.success) {
                  console.log(`Order ${result.orderId} completed successfully`);
                  // Refresh portfolio after successful order
                  cryptoApi.getPortfolioHoldings().subscribe(holdings => {
                    const totalValue = holdings.reduce((sum, h) => sum + h.totalValue, 0);
                    const totalCost = holdings.reduce((sum, h) => sum + (h.quantity * h.averageBuyPrice), 0);
                    patchState(store, {
                      portfolio: {
                        holdings,
                        totalValue,
                        totalProfitLoss: totalValue - totalCost,
                        totalProfitLossPercentage: ((totalValue - totalCost) / totalCost) * 100
                      }
                    });
                  });
                }
                patchState(store, { orderLoadingState: 'success' });
              }),
              catchError(error => {
                patchState(store, {
                  orderLoadingState: 'error',
                  orderError: error
                });
                return of(null);
              })
            )
          )
        )
      ),

      // Batch load assets with concatMap (sequential processing)
      loadAssetsBatch: rxMethod<string[][]>(
        pipe(
          // concatMap processes batches sequentially, waiting for each to complete
          concatMap(batches => {
            patchState(store, { assetsLoadingState: 'loading' });

            // Process each batch sequentially
            return batches.reduce(
              (acc$, batch) => acc$.pipe(
                concatMap(accumulated =>
                  cryptoApi.getAssetsBatch(batch).pipe(
                    map(newAssets => [...accumulated, ...newAssets]),
                    catchError(() => of(accumulated))
                  )
                )
              ),
              of([] as CryptoAsset[])
            );
          }),
          tap(assets => {
            patchState(store, {
              assets: [...store.assets(), ...assets],
              assetsLoadingState: 'success'
            });
          })
        )
      ),

      // Subscribe to real-time price updates
      subscribeToPriceUpdates: rxMethod<void>(
        pipe(
          switchMap(() =>
            // combineLatest - combines latest values from multiple streams
            combineLatest([
              cryptoApi.getPriceUpdatesStream(),
              of(store.favorites()).pipe(startWith(store.favorites()))
            ])
          ),
          tap(([update, favorites]) => {
            const currentAssets = store.assets();
            const updatedAssets = currentAssets.map(asset => {
              if (asset.id === update.id) {
                return {
                  ...asset,
                  price: update.price,
                  priceChange24h: asset.priceChange24h + update.change,
                  priceChangePercentage24h:
                    ((asset.priceChange24h + update.change) / update.previousPrice) * 100,
                  sparkline: [...asset.sparkline.slice(1), update.price],
                  lastUpdated: update.timestamp
                };
              }
              return asset;
            });

            // Track recent updates for UI animations
            const newPriceUpdates = new Map(store.priceUpdates());
            newPriceUpdates.set(update.id, update);

            // Keep only last 10 updates
            if (newPriceUpdates.size > 10) {
              const firstKey = newPriceUpdates.keys().next().value;
              if (firstKey) {
                newPriceUpdates.delete(firstKey);
              }
            }

            patchState(store, {
              assets: updatedAssets,
              priceUpdates: newPriceUpdates
            });
          })
        )
      ),

      // Refresh market stats
      refreshMarketStats: rxMethod<void>(
        pipe(
          tap(() => patchState(store, { statsLoadingState: 'loading' })),
          switchMap(() =>
            cryptoApi.getMarketStats().pipe(
              catchError(error => {
                patchState(store, {
                  statsLoadingState: 'error',
                  statsError: error
                });
                return of(null);
              })
            )
          ),
          filter((stats): stats is MarketStats => stats !== null),
          tap(stats => patchState(store, {
            marketStats: stats,
            statsLoadingState: 'success'
          }))
        )
      ),

      // UI State methods (synchronous)
      selectAsset(assetId: string | null): void {
        patchState(store, { selectedAssetId: assetId });
      },

      toggleFavorite(assetId: string): void {
        const currentFavorites = store.favorites();
        const newFavorites = currentFavorites.includes(assetId)
          ? currentFavorites.filter(id => id !== assetId)
          : [...currentFavorites, assetId];
        patchState(store, { favorites: newFavorites });
      },

      updateSearchFilter(filter: Partial<SearchFilter>): void {
        patchState(store, {
          searchFilter: { ...store.searchFilter(), ...filter }
        });
      },

      clearErrors(): void {
        patchState(store, {
          assetsError: null,
          newsError: null,
          statsError: null,
          portfolioError: null,
          orderError: null
        });
      },

      retryLoadAssets(): void {
        patchState(store, { assetsError: null });
        cryptoApi.getAllAssets().pipe(
          tap(assets => patchState(store, {
            assets,
            assetsLoadingState: 'success'
          })),
          catchError(error => {
            patchState(store, {
              assetsLoadingState: 'error',
              assetsError: error
            });
            return of([]);
          })
        ).subscribe();
      }
    };
  }),

  // Note: Auto-initialization removed for SSR compatibility
  // Components should call store.loadAllData() on init
);

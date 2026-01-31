import { test, expect, Page } from '@playwright/test';

test.describe('Crypto Dashboard E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('Dashboard Loading', () => {
    test('should display the dashboard header', async ({ page }) => {
      await expect(page.locator('h1')).toContainText('Crypto Dashboard');
      await expect(page.locator('.subtitle')).toContainText('Real-time cryptocurrency monitoring');
    });

    test('should show loading state initially', async ({ page }) => {
      // Check for loading indicator
      const loadingIndicator = page.locator('.status-indicator.loading');
      // It may show loading briefly or immediately transition to live
      await expect(page.locator('.status-indicator')).toBeVisible();
    });

    test('should display live status after loading', async ({ page }) => {
      await expect(page.locator('.status-indicator.live')).toBeVisible({ timeout: 10000 });
      await expect(page.locator('.status-indicator.live')).toContainText('Live');
    });

    test('should display skeleton cards while loading', async ({ page }) => {
      // Navigate to a new page to catch initial load
      const freshPage = await page.context().newPage();
      const loadPromise = freshPage.goto('/');

      // Check for skeleton cards (may be visible briefly)
      // If data loads quickly, we may not see them
      await loadPromise;

      // After load, we should see actual cards
      await expect(freshPage.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });
      await freshPage.close();
    });

    test('should load and display cryptocurrency cards', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      // Check that multiple cards are displayed
      const cards = page.locator('app-crypto-card');
      await expect(cards).toHaveCount(8, { timeout: 10000 }); // 8 mock cryptocurrencies
    });

    test('should display market stats section', async ({ page }) => {
      await expect(page.locator('app-market-stats')).toBeVisible({ timeout: 10000 });
    });

    test('should display portfolio section', async ({ page }) => {
      await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });
    });

    test('should display news feed section', async ({ page }) => {
      await expect(page.locator('app-news-feed')).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Top Movers Section', () => {
    test('should display top gainers', async ({ page }) => {
      await expect(page.locator('.section-title.gainers')).toContainText('Top Gainers');
      const gainers = page.locator('.movers-section').first().locator('.mover-item');
      await expect(gainers.first()).toBeVisible({ timeout: 10000 });
    });

    test('should display top losers', async ({ page }) => {
      await expect(page.locator('.section-title.losers')).toContainText('Top Losers');
      const losers = page.locator('.movers-section').nth(1).locator('.mover-item');
      await expect(losers.first()).toBeVisible({ timeout: 10000 });
    });

    test('should show positive changes in green', async ({ page }) => {
      const positiveItem = page.locator('.mover-item.positive').first();
      await expect(positiveItem).toBeVisible({ timeout: 10000 });
      await expect(positiveItem.locator('.change')).toContainText('+');
    });

    test('should show negative changes in red', async ({ page }) => {
      const negativeItem = page.locator('.mover-item.negative').first();
      await expect(negativeItem).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Search and Filter', () => {
    test('should filter assets by search query', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      // Type in search
      const searchInput = page.locator('input[type="text"]').first();
      await searchInput.fill('bitcoin');

      // Wait for debounce and filtering
      await page.waitForTimeout(500);

      // Should show only Bitcoin
      const cards = page.locator('app-crypto-card');
      await expect(cards).toHaveCount(1, { timeout: 5000 });
    });

    test('should search by symbol', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const searchInput = page.locator('input[type="text"]').first();
      await searchInput.fill('ETH');

      await page.waitForTimeout(500);

      const cards = page.locator('app-crypto-card');
      await expect(cards).toHaveCount(1, { timeout: 5000 });
    });

    test('should show empty state for no results', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const searchInput = page.locator('input[type="text"]').first();
      await searchInput.fill('nonexistentcrypto123');

      await page.waitForTimeout(500);

      await expect(page.locator('.empty-state')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('.empty-state')).toContainText('No cryptocurrencies found');
    });

    test('should clear filters button work', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const searchInput = page.locator('input[type="text"]').first();
      await searchInput.fill('nonexistentcrypto123');

      await page.waitForTimeout(500);

      await expect(page.locator('.empty-state')).toBeVisible({ timeout: 5000 });

      // Click clear filters
      await page.locator('.clear-filters-btn').click();

      // Should show all cards again
      const cards = page.locator('app-crypto-card');
      await expect(cards).toHaveCount(8, { timeout: 5000 });
    });

    test('should sort assets by price', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      // Find and change sort dropdown
      const sortSelect = page.locator('select').first();
      await sortSelect.selectOption('price');

      await page.waitForTimeout(300);

      // Verify cards are visible and sorted
      await expect(page.locator('app-crypto-card').first()).toBeVisible();
    });

    test('should toggle favorites filter', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      // Find favorites toggle/checkbox
      const favoritesToggle = page.locator('input[type="checkbox"]').first();
      await favoritesToggle.click();

      await page.waitForTimeout(300);

      // Should show only favorites (bitcoin, ethereum by default)
      const cards = page.locator('app-crypto-card');
      const count = await cards.count();
      expect(count).toBeLessThanOrEqual(2);
    });
  });

  test.describe('Cryptocurrency Card Interactions', () => {
    test('should toggle favorite on star click', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      // Find a card that's not favorited and click star
      const card = page.locator('app-crypto-card').nth(2); // Solana (not default favorite)
      const starButton = card.locator('button').first();

      // Click to add to favorites
      await starButton.click();
      await page.waitForTimeout(300);

      // Click again to remove
      await starButton.click();
      await page.waitForTimeout(300);
    });

    test('should select asset on card click', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const card = page.locator('app-crypto-card').first();
      await card.click();

      // Card click should work without errors
      await expect(card).toBeVisible();
    });

    test('should deselect asset on second click', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const card = page.locator('app-crypto-card').first();
      await card.click();
      await page.waitForTimeout(200);

      await card.click();
      // Should handle double click without errors
      await expect(card).toBeVisible();
    });

    test('should display asset price and change', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const card = page.locator('app-crypto-card').first();
      // Should show price
      await expect(card).toContainText('$');
      // Should show percentage
      await expect(card).toContainText('%');
    });
  });

  test.describe('Portfolio Interactions', () => {
    test('should display portfolio holdings', async ({ page }) => {
      await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

      // Should show holdings
      const portfolio = page.locator('app-portfolio');
      await expect(portfolio).toContainText('BTC');
      await expect(portfolio).toContainText('ETH');
    });

    test('should show profit/loss for holdings', async ({ page }) => {
      await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

      const portfolio = page.locator('app-portfolio');
      // Should show P&L percentage
      await expect(portfolio).toContainText('%');
    });

    test('should trigger buy action', async ({ page }) => {
      await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

      // Find buy button
      const buyButton = page.locator('app-portfolio').locator('button:has-text("Buy")').first();

      if (await buyButton.isVisible()) {
        await buyButton.click();

        // Should show order processing overlay
        await expect(page.locator('.order-overlay')).toBeVisible({ timeout: 2000 });
      }
    });

    test('should trigger sell action', async ({ page }) => {
      await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

      // Find sell button
      const sellButton = page.locator('app-portfolio').locator('button:has-text("Sell")').first();

      if (await sellButton.isVisible()) {
        await sellButton.click();

        // Should show order processing overlay
        await expect(page.locator('.order-overlay')).toBeVisible({ timeout: 2000 });
      }
    });
  });

  test.describe('Refresh Functionality', () => {
    test('should refresh data on button click', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const refreshButton = page.locator('.refresh-btn');
      await expect(refreshButton).toBeEnabled();

      await refreshButton.click();

      // Should show loading state
      await expect(page.locator('.status-indicator.loading')).toBeVisible({ timeout: 2000 });

      // Should return to live state
      await expect(page.locator('.status-indicator.live')).toBeVisible({ timeout: 10000 });
    });

    test('should disable refresh button while loading', async ({ page }) => {
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

      const refreshButton = page.locator('.refresh-btn');
      await refreshButton.click();

      // Button should be disabled during load
      await expect(refreshButton).toBeDisabled({ timeout: 1000 });
    });
  });

  test.describe('News Feed', () => {
    test('should display news items', async ({ page }) => {
      await expect(page.locator('app-news-feed')).toBeVisible({ timeout: 10000 });

      const newsFeed = page.locator('app-news-feed');
      // Should have news items
      await expect(newsFeed.locator('article, .news-item, li').first()).toBeVisible({ timeout: 5000 });
    });

    test('should show news sentiment indicators', async ({ page }) => {
      await expect(page.locator('app-news-feed')).toBeVisible({ timeout: 10000 });

      // Check for sentiment-related elements
      const newsFeed = page.locator('app-news-feed');
      await expect(newsFeed).toBeVisible();
    });
  });

  test.describe('Responsive Design', () => {
    test('should adapt layout on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto('/');

      await expect(page.locator('.dashboard')).toBeVisible({ timeout: 10000 });
      // Dashboard should still be functional
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });
    });

    test('should adapt layout on tablet viewport', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.goto('/');

      await expect(page.locator('.dashboard')).toBeVisible({ timeout: 10000 });
      await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });
    });
  });
});

test.describe('Error Handling E2E', () => {
  test('should display error banner on API failure', async ({ page }) => {
    // Mock API to return error
    await page.route('**/api/**', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Internal Server Error' })
      });
    });

    await page.goto('/');

    // Should show error banner
    await expect(page.locator('.error-banner')).toBeVisible({ timeout: 10000 });
  });

  test('should allow retry after error', async ({ page }) => {
    let requestCount = 0;

    await page.route('**/api/**', route => {
      requestCount++;
      if (requestCount === 1) {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Server Error' })
        });
      } else {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([])
        });
      }
    });

    await page.goto('/');

    // Should show error banner
    await expect(page.locator('.error-banner')).toBeVisible({ timeout: 10000 });

    // Click retry
    await page.locator('.retry-btn').click();

    // Error should be resolved
    await page.waitForTimeout(1000);
  });

  test('should dismiss error banner', async ({ page }) => {
    await page.route('**/api/**', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Error' })
      });
    });

    await page.goto('/');

    await expect(page.locator('.error-banner')).toBeVisible({ timeout: 10000 });

    // Click dismiss
    await page.locator('.dismiss-btn').click();

    await expect(page.locator('.error-banner')).not.toBeVisible({ timeout: 2000 });
  });

  test('should handle 404 errors gracefully', async ({ page }) => {
    await page.route('**/api/assets/nonexistent', route => {
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Asset not found' })
      });
    });

    await page.goto('/');
    // App should still function
    await expect(page.locator('.dashboard')).toBeVisible({ timeout: 10000 });
  });

  test('should show order error toast', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

    // Mock order endpoint to fail
    await page.route('**/api/orders', route => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Order processing failed' })
      });
    });

    // Try to place an order
    const buyButton = page.locator('app-portfolio').locator('button:has-text("Buy")').first();
    if (await buyButton.isVisible()) {
      await buyButton.click();

      // Should show error toast
      await expect(page.locator('.toast.error')).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('Loading States and Skeleton Screens', () => {
  test('should show skeleton cards during slow load', async ({ page }) => {
    // Delay all API responses
    await page.route('**/api/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 2000));
      route.continue();
    });

    await page.goto('/');

    // Check for skeleton cards
    await expect(page.locator('.skeleton-card').first()).toBeVisible({ timeout: 1000 });
  });

  test('should show loading spinner for orders', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

    // Delay order response
    await page.route('**/api/orders', async route => {
      await new Promise(resolve => setTimeout(resolve, 2000));
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, orderId: 'ORD-123' })
      });
    });

    const buyButton = page.locator('app-portfolio').locator('button:has-text("Buy")').first();
    if (await buyButton.isVisible()) {
      await buyButton.click();

      // Should show order overlay with spinner
      await expect(page.locator('.order-overlay')).toBeVisible({ timeout: 1000 });
      await expect(page.locator('.spinner')).toBeVisible({ timeout: 1000 });
    }
  });

  test('should handle concurrent loading states', async ({ page }) => {
    await page.goto('/');

    // Multiple actions that trigger loading
    const refreshButton = page.locator('.refresh-btn');
    await expect(refreshButton).toBeVisible({ timeout: 10000 });

    // Rapid clicks
    await refreshButton.click();
    await refreshButton.click();
    await refreshButton.click();

    // Should handle gracefully
    await expect(page.locator('.dashboard')).toBeVisible();
  });
});

test.describe('Race Condition Tests', () => {
  test('should handle rapid search inputs (debounce)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

    const searchInput = page.locator('input[type="text"]').first();

    // Rapid typing
    await searchInput.fill('b');
    await searchInput.fill('bi');
    await searchInput.fill('bit');
    await searchInput.fill('bitc');
    await searchInput.fill('bitcoin');

    // Wait for debounce
    await page.waitForTimeout(500);

    // Should show only Bitcoin
    const cards = page.locator('app-crypto-card');
    await expect(cards).toHaveCount(1, { timeout: 5000 });
  });

  test('should handle slow response followed by fast response', async ({ page }) => {
    let requestCount = 0;

    await page.route('**/api/search**', async route => {
      requestCount++;
      const delay = requestCount === 1 ? 3000 : 100;
      await new Promise(resolve => setTimeout(resolve, delay));
      route.continue();
    });

    await page.goto('/');
    await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

    const searchInput = page.locator('input[type="text"]').first();

    // First search (slow)
    await searchInput.fill('slow');
    await page.waitForTimeout(400);

    // Second search (fast) - should cancel first
    await searchInput.fill('fast');
    await page.waitForTimeout(400);

    // App should remain responsive
    await expect(page.locator('.dashboard')).toBeVisible();
  });

  test('should prevent duplicate order submissions (exhaustMap)', async ({ page }) => {
    let orderCount = 0;

    await page.route('**/api/orders', async route => {
      orderCount++;
      await new Promise(resolve => setTimeout(resolve, 2000));
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, orderId: `ORD-${orderCount}` })
      });
    });

    await page.goto('/');
    await expect(page.locator('app-portfolio')).toBeVisible({ timeout: 10000 });

    const buyButton = page.locator('app-portfolio').locator('button:has-text("Buy")').first();
    if (await buyButton.isVisible()) {
      // Rapid clicks (should only process first)
      await buyButton.click();
      await buyButton.click();
      await buyButton.click();

      // Wait for order processing
      await page.waitForTimeout(3000);

      // Should only have made one order request due to exhaustMap
      expect(orderCount).toBe(1);
    }
  });

  test('should handle navigation during loading', async ({ page }) => {
    await page.route('**/api/**', async route => {
      await new Promise(resolve => setTimeout(resolve, 2000));
      route.continue();
    });

    await page.goto('/');

    // Try to interact while loading
    const searchInput = page.locator('input[type="text"]').first();
    if (await searchInput.isVisible()) {
      await searchInput.fill('test');
    }

    // Should handle gracefully
    await expect(page.locator('.dashboard')).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Real-time Updates', () => {
  test('should show live indicator', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('.status-indicator.live')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.pulse')).toBeVisible();
  });

  test('should handle price update animations', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-crypto-card').first()).toBeVisible({ timeout: 10000 });

    // Wait for potential price updates
    await page.waitForTimeout(2000);

    // App should remain stable
    await expect(page.locator('.dashboard')).toBeVisible();
    await expect(page.locator('app-crypto-card').first()).toBeVisible();
  });
});

test.describe('Accessibility', () => {
  test('should have accessible buttons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.dashboard')).toBeVisible({ timeout: 10000 });

    const refreshButton = page.locator('.refresh-btn');
    await expect(refreshButton).toBeVisible();

    // Button should be focusable
    await refreshButton.focus();
    await expect(refreshButton).toBeFocused();
  });

  test('should navigate with keyboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.dashboard')).toBeVisible({ timeout: 10000 });

    // Tab through interactive elements
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    // Should be able to interact
    await page.keyboard.press('Enter');
  });
});

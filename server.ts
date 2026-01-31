import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr/node';
import express, { Request, Response, NextFunction } from 'express';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bootstrap from './src/main.server';

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');
const indexHtml = join(serverDistFolder, 'index.server.html');

const app = express();
const commonEngine = new CommonEngine();

// ============================================
// API ROUTES (Server Middleware)
// ============================================

// API middleware for crypto data
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    server: 'Angular SSR Server'
  });
});

// API route for crypto assets
app.get('/api/assets', async (req: Request, res: Response) => {
  try {
    const assets = [
      { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin', price: 67500, change24h: 1.88 },
      { id: 'ethereum', symbol: 'ETH', name: 'Ethereum', price: 3450, change24h: -1.29 },
      { id: 'solana', symbol: 'SOL', name: 'Solana', price: 178, change24h: 7.55 },
      { id: 'cardano', symbol: 'ADA', name: 'Cardano', price: 0.62, change24h: -7.46 }
    ];
    res.json(assets);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch assets' });
  }
});

// API route for market stats
app.get('/api/stats', async (req: Request, res: Response) => {
  try {
    const stats = {
      totalMarketCap: 1835000000000,
      total24hVolume: 49090000000,
      btcDominance: 52.3,
      activeAssets: 8,
      lastUpdated: new Date().toISOString()
    };
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// API route for news
app.get('/api/news', async (req: Request, res: Response) => {
  try {
    const news = [
      {
        id: '1',
        title: 'Bitcoin Reaches New Monthly High',
        source: 'CryptoNews',
        sentiment: 'positive',
        publishedAt: new Date().toISOString()
      },
      {
        id: '2',
        title: 'Ethereum Layer 2 Solutions Growing',
        source: 'BlockchainToday',
        sentiment: 'positive',
        publishedAt: new Date().toISOString()
      }
    ];
    res.json(news);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch news' });
  }
});

// API route for portfolio
app.get('/api/portfolio', async (req: Request, res: Response) => {
  try {
    const portfolio = {
      holdings: [
        { assetId: 'bitcoin', symbol: 'BTC', quantity: 0.5, value: 33750, profitLoss: 11250 },
        { assetId: 'ethereum', symbol: 'ETH', quantity: 5, value: 17250, profitLoss: 3250 }
      ],
      totalValue: 51000,
      totalProfitLoss: 14500
    };
    res.json(portfolio);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
});

// ============================================
// STATIC FILES & SSR
// ============================================

// Serve static files from /browser
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

// All regular routes use the Angular engine
app.get('*', (req: Request, res: Response, next: NextFunction) => {
  const { protocol, originalUrl, headers } = req;
  const baseUrl = req.baseUrl || '/';

  commonEngine
    .render({
      bootstrap,
      documentFilePath: indexHtml,
      url: `${protocol}://${headers.host}${originalUrl}`,
      publicPath: browserDistFolder,
      providers: [{ provide: APP_BASE_HREF, useValue: baseUrl }],
    })
    .then((html) => res.send(html))
    .catch((err) => {
      console.error('SSR Error Details:');
      console.error('Error name:', err.name);
      console.error('Error message:', err.message);
      console.error('Error code:', err.code);
      if (err.stack) {
        console.error('Error stack:', err.stack);
      }
      if (err.cause) {
        console.error('Error cause:', err.cause);
      }
      // Send error response with details
      res.status(500).json({
        error: 'SSR Rendering failed',
        message: err.message,
        name: err.name
      });
    });
});

// Start the server
const port = process.env['PORT'] || 4000;
app.listen(port, () => {
  console.log(`Node Express server listening on http://localhost:${port}`);
});

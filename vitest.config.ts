import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.spec.ts', 'src/**/*.test.ts'],
    exclude: ['e2e/**/*', 'node_modules/**/*'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      reportsDirectory: './coverage',
      include: [
        'src/app/services/**/*.ts',
        'src/app/store/**/*.ts'
      ],
      exclude: [
        '**/*.spec.ts',
        '**/*.test.ts',
        '**/index.ts',
        '**/models/**/*.ts',
        '**/mocks/**/*.ts'
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 65,
        statements: 80
      }
    },
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 15000,
    pool: 'forks',
    isolate: true,
    server: {
      deps: {
        inline: [/@angular/, /@ngrx/, /rxjs/]
      }
    }
  },
  resolve: {
    alias: {
      '@app': '/src/app',
      '@test': '/src/test'
    }
  }
});

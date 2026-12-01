// Separate from vite.config.js so the Base44 dev-server plugin doesn't run during unit tests.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.{js,ts}'], environment: 'node' } });

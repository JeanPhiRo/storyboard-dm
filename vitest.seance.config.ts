import { defineConfig } from 'vitest/config';

// À part des tests unitaires : il faut un navigateur et la version construite (npm run build).
export default defineConfig({ test: { environment: 'node', include: ['tests/seance/**/*.test.ts'], testTimeout: 90_000, hookTimeout: 60_000 } });

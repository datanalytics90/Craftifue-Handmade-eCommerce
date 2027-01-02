import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The same "@/" paths the app uses. The database tests share one database, so files run one at a time.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: { fileParallelism: false },
});

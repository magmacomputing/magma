import { defineConfig } from 'tsdown';
import { createPluginConfig } from '../tsdown.shared.ts';

/**
 * Local override required because `@tempo-kit/plugin-batch` is a Node.js `worker_threads`
 * plugin with an additional `src/worker.ts` entrypoint and does not emit browser IIFE bundles.
 */
export default defineConfig(createPluginConfig({
	entry: ['src/index.ts', 'src/install.ts', 'src/worker.ts'],
	formats: ['esm'],
	platform: 'node',
}));

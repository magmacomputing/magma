import { defineConfig } from 'tsdown';
import { createPluginConfig } from '../tsdown.shared.ts';

/**
 * Local override required because `@tempo-kit/plugin-roman` exposes an opt-in
 * `src/consuls.ts` subpath entrypoint (`@tempo-kit/plugin-roman/consuls`) alongside
 * the standard `src/index.ts` and `src/install.ts` pair.
 */
export default defineConfig(createPluginConfig(['src/index.ts', 'src/install.ts', 'src/consuls.ts']));

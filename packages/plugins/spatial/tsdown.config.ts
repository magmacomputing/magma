import { defineConfig } from 'tsdown';
import { createPluginConfig } from '../tsdown.shared.ts';

/**
 * Local override required to inline `tempo-fns` helpers (`alwaysBundle: [/^tempo-fns/]`)
 * into `@tempo-kit/plugin-spatial`'s ESM output so the package stays zero-dependency at runtime.
 */
export default defineConfig(createPluginConfig({
	entry: ['src/index.ts', 'src/install.ts'],
	alwaysBundle: [/^tempo-fns/],
}));

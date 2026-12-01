import { defineConfig } from 'tsdown';
import { createPluginConfig } from '../tsdown.shared.ts';

/**
 * Local override required because `@tempo-kit/plugin-cultural` exposes granular,
 * tree-shakeable subpath entrypoints for each individual Term and calendar factory
 * beyond the standard `src/index.ts` and `src/install.ts` pair.
 */
export default defineConfig(createPluginConfig([
	'src/index.ts',
	'src/zodiac.ts',
	'src/eastern.ts',
	'src/nengo.ts',
	'src/hijri.ts',
	'src/hebrew.ts',
	'src/jieqi.ts',
	'src/liturgical.ts',
	'src/quarter-days.ts',
	'src/generation.ts',
	'src/calendar.ts',
	'src/persian.ts',
	'src/indian.ts',
	'src/ethiopian.ts',
	'src/coptic.ts',
	'src/buddhist.ts',
	'src/chinese-lunar.ts',
	'src/install.ts',
]));

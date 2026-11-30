import { defineConfig } from 'tsup';
import { sharedConfig } from '../tsup.shared.ts';

export default defineConfig({
	...sharedConfig,
	entry: [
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
	],
});

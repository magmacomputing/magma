import { definePlugin } from 'tempo-kit/plugin/sdk';
import type { Tempo } from 'tempo-kit';

import {
	ZodiacTerm,
	SunSignTerm,
	StarSignTerm,
	ZODIAC_KEYS,
	type WesternZodiacKey,
	type WesternZodiacScope,
} from './zodiac.js';
import {
	EasternTerm,
	LunarSignTerm,
	EasternZodiacTerm,
	EASTERN_ANIMAL_KEYS,
	type EasternAnimalKey,
	type EasternZodiacScope,
	type LunarZodiacVariants,
	type RegionalVariant,
} from './eastern.js';
import {
	NengoTerm,
	WarekiTerm,
	NENGO_KEYS,
	type NengoKey,
	type NengoScope,
} from './nengo.js';
import {
	HijriTerm,
	IslamicTerm,
	createHijriTerm,
	HIJRI_MONTH_KEYS,
	type HijriCalendar,
	type HijriMonthKey,
	type HijriOptions,
	type HijriScope,
} from './hijri.js';
import {
	HebrewTerm,
	HEBREW_MONTH_KEYS,
	type HebrewMonthKey,
	type HebrewScope,
} from './hebrew.js';
import {
	JieqiTerm,
	SekkiTerm,
	JIEQI_KEYS,
	type JieqiKey,
	type JieqiScope,
	type JieqiVariant,
	type JieqiVariants,
} from './jieqi.js';
import {
	LiturgicalTerm,
	EcclesiasticalTerm,
	LITURGICAL_KEYS,
	type LiturgicalColor,
	type LiturgicalKey,
	type LiturgicalScope,
	type LiturgicalYearCycle,
} from './liturgical.js';
import {
	QuarterDaysTerm,
	CrossQuarterTerm,
	createQuarterDaysTerm,
	QUARTER_DAY_KEYS,
	ENGLISH_QUARTER_DAY_KEYS,
	SCOTTISH_QUARTER_DAY_KEYS,
	CELTIC_QUARTER_DAY_KEYS,
	type QuarterDayKey,
	type QuarterDayScope,
	type QuarterDayTradition,
	type QuarterDaysOptions,
} from './quarter-days.js';
import {
	GenerationTerm,
	createGenerationTerm,
	GENERATION_KEYS,
	DEFAULT_GENERATION_RANGES,
	type GenerationKey,
	type GenerationOptions,
	type GenerationRange,
	type GenerationScope,
} from './generation.js';
import {
	createCalendarTerm,
	type CalendarTermOptions,
	type CalendarTermScope,
} from './calendar.js';
import type { OpenTermSpan } from './span.js';

export const CulturalTerms = [
	ZodiacTerm,
	EasternTerm,
	NengoTerm,
	HijriTerm,
	HebrewTerm,
	JieqiTerm,
	LiturgicalTerm,
	QuarterDaysTerm,
	GenerationTerm,
] as const;

export const CulturalPlugin = definePlugin({
	name: '@tempo-kit/plugin-cultural',
	version: '1.1.0',
	install(TempoClass: typeof Tempo) {
		TempoClass.use([
			ZodiacTerm,
			EasternTerm,
			NengoTerm,
			HijriTerm,
			HebrewTerm,
			JieqiTerm,
			LiturgicalTerm,
			QuarterDaysTerm,
			GenerationTerm,
		]);
	},
});

export {
	ZodiacTerm,
	SunSignTerm,
	StarSignTerm,
	ZODIAC_KEYS,
	EasternTerm,
	LunarSignTerm,
	EasternZodiacTerm,
	EASTERN_ANIMAL_KEYS,
	NengoTerm,
	WarekiTerm,
	NENGO_KEYS,
	HijriTerm,
	IslamicTerm,
	createHijriTerm,
	HIJRI_MONTH_KEYS,
	HebrewTerm,
	HEBREW_MONTH_KEYS,
	JieqiTerm,
	SekkiTerm,
	JIEQI_KEYS,
	LiturgicalTerm,
	EcclesiasticalTerm,
	LITURGICAL_KEYS,
	QuarterDaysTerm,
	CrossQuarterTerm,
	createQuarterDaysTerm,
	QUARTER_DAY_KEYS,
	ENGLISH_QUARTER_DAY_KEYS,
	SCOTTISH_QUARTER_DAY_KEYS,
	CELTIC_QUARTER_DAY_KEYS,
	GenerationTerm,
	createGenerationTerm,
	GENERATION_KEYS,
	DEFAULT_GENERATION_RANGES,
	createCalendarTerm,
};

export type {
	WesternZodiacKey,
	WesternZodiacScope,
	EasternAnimalKey,
	EasternZodiacScope,
	LunarZodiacVariants,
	RegionalVariant,
	NengoKey,
	NengoScope,
	HijriCalendar,
	HijriMonthKey,
	HijriOptions,
	HijriScope,
	HebrewMonthKey,
	HebrewScope,
	JieqiKey,
	JieqiScope,
	JieqiVariant,
	JieqiVariants,
	LiturgicalColor,
	LiturgicalKey,
	LiturgicalScope,
	LiturgicalYearCycle,
	QuarterDayKey,
	QuarterDayScope,
	QuarterDayTradition,
	QuarterDaysOptions,
	GenerationKey,
	GenerationOptions,
	GenerationRange,
	GenerationScope,
	CalendarTermOptions,
	CalendarTermScope,
	OpenTermSpan,
};

export default CulturalPlugin;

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
import type { OpenTermSpan } from './span.js';

export const CulturalTerms = [
	ZodiacTerm,
	EasternTerm,
	NengoTerm,
	HijriTerm,
	HebrewTerm,
] as const;

export const CulturalPlugin = definePlugin({
	name: '@tempo-kit/plugin-cultural',
	version: '1.1.0',
	install(TempoClass: typeof Tempo) {
		TempoClass.use([ZodiacTerm, EasternTerm, NengoTerm, HijriTerm, HebrewTerm]);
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
	OpenTermSpan,
};

export default CulturalPlugin;

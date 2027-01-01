import { sym } from './support.symbol.js';
import { Enum } from '#library/enumerate.library.js';
import { proxify } from '#library/proxy.library.js';
import { allDescriptors } from '#library/reflection.library.js';
import { looseIndex } from '#library/object.library.js';
import { defineProp } from '#library/primitive.library.js';
import type { OwnOf, KeyOf, ValueOf, LooseUnion } from '#library/type.library.js';

/** calendar seasons */
export const SEASON = Enum.from({
	/** Spring season */ Spring: 'spring',
	/** Summer season */ Summer: 'summer',
	/** Autumn season */ Autumn: 'autumn',
	/** Winter season */ Winter: 'winter',
}, false);
export type SEASON = ValueOf<typeof SEASON>

/** cardinal directions */
export const COMPASS = looseIndex<string, string>()(Enum.from({
	/** North direction */ North: 'north',
	/** South direction */ South: 'south',
	/** East direction */ East: 'east',
	/** West direction */ West: 'west',
	/** Equator zone */ Equator: 'equator',
}, false));
export type COMPASS = LooseUnion<ValueOf<typeof COMPASS>>

/**
 * Various enumerations used throughout the Tempo library.
 * These are exported, accessible via the `Tempo.enums` namespace, with core domain enums also exposed as top-level static getters on the Tempo class.
 */

/** @internal LIVE state for all registries */
export const DEFAULTS = {
	NUMBER: {
		/** number value 0 */ zero: 0,
		/** number value 1 */ one: 1,
		/** number value 2 */ two: 2,
		/** number value 3 */ three: 3,
		/** number value 4 */ four: 4,
		/** number value 5 */ five: 5,
		/** number value 6 */ six: 6,
		/** number value 7 */ seven: 7,
		/** number value 8 */ eight: 8,
		/** number value 9 */ nine: 9,
		/** number value 10 */ ten: 10,
	},
	ORDINAL: {
		/** ordinal value 0 */ current: 0,
		/** ordinal value 1 */ first: 1,
		/** ordinal value 2 */ second: 2,
		/** ordinal value 3 */ third: 3,
		/** ordinal value 4 */ fourth: 4,
		/** ordinal value 5 */ fifth: 5,
		/** ordinal value 6 */ sixth: 6,
		/** ordinal value 7 */ seventh: 7,
		/** ordinal value 8 */ eighth: 8,
		/** ordinal value 9 */ ninth: 9,
		/** ordinal value 10 */ tenth: 10,
		/** ordinal value -1 */ last: -1,
	},
	DURATION: {
		/** approx number of seconds in a year */								year: 31_536_000,
		/** approx number of seconds in a month */							month: 2_628_000,
		/** number of seconds in a week */											week: 604_800,
		/** number of seconds in a day */												day: 86_400,
		/** number of seconds in an hour */											hour: 3_600,
		/** number of seconds in a minute */										minute: 60,
		/** one second */																				second: 1,
		/** number of seconds in a millisecond */								millisecond: .001,
		/** number of seconds in a microsecond */								microsecond: .000_001,
		/** number of seconds in a nanosecond */								nanosecond: .000_000_001,
	},
	TIMEZONE: {
		/** Coordinated Universal Time */ 'utc': 'UTC',
		/** Greenwich Mean Time */ 'gmt': 'UTC',
		/** Eastern Standard Time */ 'est': 'America/New_York',
		/** Eastern Daylight Time */ 'edt': 'America/New_York',
		/** Central Standard Time */ 'cst': 'America/Chicago',
		/** Central Daylight Time */ 'cdt': 'America/Chicago',
		/** Mountain Standard Time */ 'mst': 'America/Denver',
		/** Mountain Daylight Time */ 'mdt': 'America/Denver',
		/** Pacific Standard Time */ 'pst': 'America/Los_Angeles',
		/** Pacific Daylight Time */ 'pdt': 'America/Los_Angeles',
		/** Australian Eastern Standard Time */ 'aest': 'Australia/Sydney',
		/** Australian Eastern Daylight Time */ 'aedt': 'Australia/Sydney',
		/** Australian Central Standard Time */ 'acst': 'Australia/Adelaide',
		/** Australian Central Daylight Time */ 'acdt': 'Australia/Adelaide',
		/** Australian Western Standard Time */ 'awst': 'Australia/Perth',
		/** New Zealand Time */ 'nzt': 'Pacific/Auckland',
		/** New Zealand Standard Time */ 'nzst': 'Pacific/Auckland',
		/** New Zealand Daylight Time */ 'nzdt': 'Pacific/Auckland',
		/** Central European Time */ 'cet': 'Europe/Paris',
		/** Central European Summer Time */ 'cest': 'Europe/Paris',
		/** Eastern European Time */ 'eet': 'Europe/Helsinki',
		/** Eastern European Summer Time */ 'eest': 'Europe/Helsinki',
		/** India Standard Time */ 'ist': 'Asia/Kolkata',
		/** Nepal Time */ 'npt': 'Asia/Kathmandu',
		/** Japan Standard Time */ 'jst': 'Asia/Tokyo',
	},
	DURATIONS: {
		/** approx number of milliseconds in a year */					years: 31_536_000_000,
		/** approx number of milliseconds in a month */					months: 2_628_000_000,
		/** number of milliseconds in a week */									weeks: 604_800_000,
		/** number of milliseconds in a day */									days: 86_400_000,
		/** number of milliseconds in an hour */								hours: 3_600_000,
		/** number of milliseconds in a minute */								minutes: 60_000,
		/** number of milliseconds in a second */								seconds: 1_000,
		/** one millisecond */																	milliseconds: 1,
		/** number of milliseconds in a microsecond */					microseconds: .001,
		/** number of milliseconds in a nanosecond */						nanoseconds: .000_001,
	},
	FORMAT: {
		/** useful for standard date display */									display: '{www}, {dd} {mmm} {yyyy}',
		/** useful for standard datestamps */										weekDate: '{www}, {yyyy}-{mmm}-{dd}',
		/** useful for standard timestamps */										weekTime: '{www}, {yyyy}-{mmm}-{dd} {hh}:{mi}:{ss}',
		/** useful for standard full timestamps */							weekStamp: '{www}, {yyyy}-{mmm}-{dd} {hh}:{mi}:{ss}.{ff}',
		/** useful for readable month and day */								dayMonth: '{dd}-{mmm}',
		/** useful for readable year, month and day */					dayDate: '{dd}-{mmm}-{yyyy}',
		/** display with Time */																dayTime: '{dd}-{mmm}-{yyyy} {hh}:{mi}:{ss}',
		/** useful for stamping logs */													logStamp: '{ymd}T{hms}.{ff}',
		/** useful for sorting display-strings */								sortTime: '{yyyy}-{mm}-{dd} {hh}:{mi}:{ss}',
		/** useful for sorting week order */										yearWeek: '{yow}{woy}',
		/** useful for sorting month order */										yearMonth: '{yyyy}{mm}',
		/** useful for sorting date order */										yearMonthDay: '{ymd}',
		/** just Date portion */																date: '{yyyy}-{mm}-{dd}',
		/** just Time portion */																time: '{hh}:{mi}:{ss}',
		/** relative day label (e.g. Today, Yesterday, date) */	relDay: '{relDay}',
		/** relative day and time (e.g. Today at 2:30 PM) */		relTime: '{relTime}',
	},
	/** @deprecated Use `null` (for unbounded `Interval` boundaries) or `±Infinity` (for numeric comparisons); scheduled for removal in v6.0.0. */
	LIMIT: {
		/** @deprecated Tempo(31-Dec-9999.23:59:59).ns — use `null` for unbounded end boundaries or `Infinity` for numeric comparisons; scheduled for removal in v6.0.0. */
		get maxTempo() { return Temporal.Instant.from('9999-12-31T23:59:59.999999999+00:00').epochNanoseconds },
		/** @deprecated Tempo(01-Jan-1000.00:00:00).ns — use `null` for unbounded start boundaries or `-Infinity` for numeric comparisons; scheduled for removal in v6.0.0. */
		get minTempo() { return Temporal.Instant.from('1000-01-01T00:00+00:00').epochNanoseconds },
	},
	MONTH_DAY: {
		/** supported locales for month-day disambiguation */		locales: ['en-US', 'en-AS'],
		/** layout patterns for month-day parsing */						layouts: [['dayMonthYearShort', 'monthDayYearShort'], ['dayMonthYear', 'monthDayYear']],
		/** timezone mappings for locale-based month-day ordering */ timezones: {
			/** US timezones that use month/day/year format */ 'en-US': [
				"America/Adak", "America/Anchorage", "America/Boise", "America/Chicago", "America/Denver",
				"America/Detroit", "America/Indiana/Indianapolis", "America/Indiana/Knox", "America/Indiana/Marengo",
				"America/Indiana/Petersburg", "America/Indiana/Tell_City", "America/Indiana/Vevay", "America/Indiana/Vincennes",
				"America/Indiana/Winamac", "America/Indianapolis", "America/Juneau", "America/Kentucky/Louisville",
				"America/Kentucky/Monticello", "America/Los_Angeles", "America/Louisville", "America/Menominee",
				"America/Metlakatla", "America/New_York", "America/Nome", "America/North_Dakota/Beulah",
				"America/North_Dakota/Center", "America/North_Dakota/New_Salem", "America/Phoenix", "America/Sitka",
				"America/Yakutat", "Pacific/Honolulu",
				"US/Aleutian", "US/Alaska", "US/Arizona", "US/Central", "US/Eastern", "US/Mountain", "US/Pacific",
			],
			/** American Samoa timezones */ 'en-AS': [
				"Pacific/Pago_Pago"
			]
		}
	},
	LOCALE: {} as Record<string, Record<string, any>>,
} as const;

/** @internal Centralized mutable state for all extendable registries */
export const STATE = {
	NUMBER: allDescriptors(DEFAULTS.NUMBER),
	ORDINAL: allDescriptors(DEFAULTS.ORDINAL),
	DURATION: allDescriptors(DEFAULTS.DURATION),
	TIMEZONE: allDescriptors(DEFAULTS.TIMEZONE),
	DURATIONS: allDescriptors(DEFAULTS.DURATIONS),
	FORMAT: allDescriptors(DEFAULTS.FORMAT),
	LIMIT: allDescriptors(DEFAULTS.LIMIT),
	MONTH_DAY: allDescriptors(DEFAULTS.MONTH_DAY),
	LOCALE: allDescriptors(DEFAULTS.LOCALE),
}

const defineExtensible = (target: any) => defineProp(target, sym.$Extensible, true, 'sealed');
defineExtensible(STATE.NUMBER);
defineExtensible(STATE.ORDINAL);
defineExtensible(STATE.FORMAT);
defineExtensible(STATE.TIMEZONE);
defineExtensible(STATE.DURATION);
defineExtensible(STATE.DURATIONS);
defineExtensible(STATE.MONTH_DAY);
defineExtensible(STATE.LOCALE);

/** Gregorian calendar week-days (short-form) */
export const WEEKDAY = Enum.from({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 });
/** Gregorian calendar week-days (long-form) */
export const WEEKDAYS = Enum.from({ Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7 });

export type WEEKDAY = KeyOf<typeof WEEKDAY>
export type Weekday = ValueOf<typeof WEEKDAY>
export type WEEKDAYS = KeyOf<typeof WEEKDAYS>
export type Weekdays = ValueOf<typeof WEEKDAYS>

/** Gregorian calendar months (short-form) */
export const MONTH = Enum.from({ Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 });
/** Gregorian calendar months (long-form) */
export const MONTHS = Enum.from({ January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 });

export type MONTH = KeyOf<typeof MONTH>
export type Month = ValueOf<typeof MONTH>
export type MONTHS = KeyOf<typeof MONTHS>
export type Months = ValueOf<typeof MONTHS>

/** number names (0-10) */
export const NUMBER = looseIndex<string, number>()(Enum.from(STATE.NUMBER, false));
export type NUMBER = typeof NUMBER;
export type Number = KeyOf<typeof NUMBER>

/** ordinal names */
export const ORDINAL = looseIndex<string, number>()(Enum.from(STATE.ORDINAL, false));
export type ORDINAL = typeof ORDINAL;
export type Ordinal = KeyOf<typeof ORDINAL>;

/** common time-zone aliases */
export const TIMEZONE = looseIndex<string, string>()(proxify(STATE.TIMEZONE, 'readonly'));
export type TIMEZONE = typeof TIMEZONE;
export type Timezone = ValueOf<typeof TIMEZONE>

/** number of seconds in a time unit */
export const DURATION = Enum.from(STATE.DURATION, false);
export type DURATION = KeyOf<typeof DURATION>

/** number of milliseconds in a time unit */
export const DURATIONS = Enum.from(STATE.DURATIONS, false);
export type DURATIONS = KeyOf<typeof DURATIONS>

/** common format aliases */
export const FORMAT = looseIndex<string, string>()(Enum.from(STATE.FORMAT, false));
export type FORMAT = typeof FORMAT;
export type Format = LooseUnion<KeyOf<typeof FORMAT> & string>

/** mapping of format names to instance-resolutions */
export type Formats = {
	[K in keyof OwnOf<typeof FORMAT>]: string;
} & Record<string, string>;

/** Enum registry of format strings */
export type FormatEnum = Enum.wrap<Formats>;

/** Temporal limits (min/max date bounds) */
export const LIMIT = proxify(STATE.LIMIT, 'readonly');

/** regional month-day-year parsing settings */
export const MONTH_DAY = proxify(STATE.MONTH_DAY, 'readonly');

/** localized dictionary translations */
export const LOCALE = proxify(STATE.LOCALE, 'frozen');

/** date-time element tokens */
const elementKeys = ['yy', 'mm', 'wy', 'ww', 'woy', 'dd', 'hh', 'mi', 'ss', 'ms', 'us', 'ns'] as const;
export const ELEMENT = Enum.from({
	/** Year element */ yy: 'year',
	/** Month element */ mm: 'month',
	/** @internal ISO week number element */ wy: 'week',
	/** Week element */ ww: 'week',
	/** ISO week number element */ woy: 'week',
	/** Day element */ dd: 'day',
	/** Hour element */ hh: 'hour',
	/** Minute element */ mi: 'minute',
	/** Second element */ ss: 'second',
	/** Millisecond element */ ms: 'millisecond',
	/** Microsecond element */ us: 'microsecond',
	/** Nanosecond element */ ns: 'nanosecond',
}, false);
export type ELEMENT = ValueOf<typeof ELEMENT>
export type Element = KeyOf<typeof ELEMENT>

/** allowed mutation keys for .set() and .add() */
const mutationKeys = [...elementKeys, 'yw', 'yow', 'isoYear', 'isoyear', 'isoWeek', 'isoweek', 'event', 'period', 'clock', 'time', 'date', 'start', 'mid', 'end'] as const;
export const MUTATION = Enum.from(mutationKeys, false);
export type MUTATION = ValueOf<typeof MUTATION>
export type Mutation = KeyOf<typeof MUTATION>

/** allowed keys for ZonedDateTime-like objects */
const zonedDateTimeKeys = ['value', 'timeZoneId', 'calendarId', 'monthCode', 'offset', 'timeZone', 'calendar', 'year', 'month', 'day', 'hour', 'minute', 'second', ...elementKeys] as const;
export const ZONED_DATE_TIME = Enum.from(zonedDateTimeKeys, false);
export type ZONED_DATE_TIME = ValueOf<typeof ZONED_DATE_TIME>
export type ZonedDateTime = KeyOf<typeof ZONED_DATE_TIME>

/** allowed keys for Tempo configuration options */
const configKeys = ['config', 'parse', 'value', 'intl', 'localeInfo', 'store', 'discovery', 'debug', 'catch', 'silent', 'timeZone', 'calendar', 'locale', 'sphere', 'geo', 'latitude', 'lat', 'longitude', 'lng', 'timeStamp', 'registry', 'plugins', 'extends', 'cache'] as const;
export const CONFIG = Enum.from(configKeys, false);
export type Config = KeyOf<typeof CONFIG>

/** initialization strategies */
export const MODE = Enum.from({
	/** automatic initialization mode */ Auto: 'auto',
	/** strict initialization mode */ Strict: 'strict',
	/** deferred initialization mode */ Defer: 'defer',
}, false);
export type MODE = ValueOf<typeof MODE>

/** cache operation modes */
export const CACHE = Enum.from({
	/** cache disabled */ Off: false,
	/** cache enabled */ On: true,
	/** refresh cache */ Refresh: 'refresh',
}, false);
export type CACHE = ValueOf<typeof CACHE>

/** interval and range boundary inclusivity modes */
export const BOUNDS = Enum.from({
	/** start <= t < end (default half-open) */ halfOpen: '[)',
	/** start <= t <= end (closed / inclusive) */ inclusive: '[]',
	/** start < t < end (open / exclusive) */ exclusive: '()',
	/** start < t <= end (left-open / right-closed) */ leftOpen: '(]',
}, false);
export type BOUNDS = ValueOf<typeof BOUNDS>

/** allowed keys for internal parse state */
const parseKeys = ['monthDay', 'planner', 'layoutOrder', 'preFilter', 'mode', 'pivot', 'snippet', 'layout', 'event', 'period', 'anchor'] as const;
export const PARSE = Enum.from(parseKeys, false);
export type Parse = KeyOf<typeof PARSE>

/** allowed keys for global discovery objects */
const discoveryKeys = ['options', 'extends', 'plugins', 'terms', 'timeZones', 'monthDay', 'intl', 'planner', 'numbers', 'ordinals', 'formats', 'ignore'] as const;
export const DISCOVERY = Enum.from(discoveryKeys, false);
export type Discovery = KeyOf<typeof DISCOVERY>

/** @internal LIVE Registries mapping (STATE key -> Enum/Proxy) */
export const REGISTRIES: Record<string, any> = {
	NUMBER, ORDINAL, DURATION, TIMEZONE, DURATIONS, FORMAT, LIMIT, MONTH_DAY, LOCALE
}

/** public-reachable enums */
export const enums = {
	SEASON,
	COMPASS,
	WEEKDAY,
	WEEKDAYS,
	MONTH,
	MONTHS,
	NUMBER,
	ORDINAL,
	TIMEZONE,
	DURATION,
	DURATIONS,
	FORMAT,
	LIMIT,
	ELEMENT,
	MUTATION,
	ZONED_DATE_TIME,
	CONFIG,
	MODE,
	CACHE,
	BOUNDS,
	PARSE,
	MONTH_DAY,
	LOCALE,
	Enum,
};

export { Enum };
export default enums;

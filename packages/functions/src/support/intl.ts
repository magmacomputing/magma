let dateTimeFormatCache: Intl.ResolvedDateTimeFormatOptions | undefined;

/**
 * Returns the resolved environment DateTimeFormat options, caching them for performance.
 */
export const getDateTimeFormatOptions = (): Intl.ResolvedDateTimeFormatOptions => {
	if (!dateTimeFormatCache)
		dateTimeFormatCache = Intl.DateTimeFormat().resolvedOptions();

	return dateTimeFormatCache;
}

const localeInstanceCache = new Map<string, Intl.Locale>();

/**
 * Returns a cached Intl.Locale instance for the given locale string.
 * Defaults to the environment locale if no string is provided.
 */
export const getLocale = (localeStr?: string): Intl.Locale => {
	const key = localeStr || getDateTimeFormatOptions().locale;

	let instance = localeInstanceCache.get(key);
	if (!instance) {
		instance = new Intl.Locale(key);
		localeInstanceCache.set(key, instance);
	}

	return instance;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

/**
 * Returns a cached Intl.DateTimeFormat instance for the given locale and options.
 */
export const getDateTimeFormat = (
	locale: string,
	options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat => {
	const key = `${locale}|${JSON.stringify(options)}`;
	let dtf = dtfCache.get(key);
	if (!dtf) {
		dtf = new Intl.DateTimeFormat(locale, options);
		if (dtfCache.size >= 128) {
			const oldest = dtfCache.keys().next().value;
			if (oldest !== undefined) dtfCache.delete(oldest);
		}
		dtfCache.set(key, dtf);
	}
	return dtf;
}

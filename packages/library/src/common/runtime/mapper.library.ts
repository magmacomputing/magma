import { CONTEXT, getContext } from '#library/utility.library.js';
import { isNullish, isNumber, isString,  isObject, isText, isFunction } from '#library/assertion.library.js';
import { hasOwn } from '#library/primitive.library.js';
import {
	DEFAULT_GEO_TTL,
	GEO_PROPERTIES,
	extractCustomProperties,
	coerceGeo,
	getStashedGeo,
	stashGeo,
	clearStashedGeo,
	setGeoProvider,
	getGeoProvider,
	normalizeCoords,
	resolveSphere,
	assembleGeoConfig,
} from './mapper.core.js';
import type {
	GeoSphere,
	GeoLookupResult,
	GeoProvider,
	ResolvedCoordinates,
	GeoOptions,
	GeoConfig,
	CoordinateInput,
} from './mapper.core.js';

export type {
	GeoSphere,
	GeoLookupResult,
	GeoProvider,
	ResolvedCoordinates,
	GeoOptions,
	GeoConfig,
	CoordinateInput,
};
export {
	GEO_PROPERTIES,
	extractCustomProperties,
	coerceGeo,
	getStashedGeo,
	stashGeo,
	clearStashedGeo,
	setGeoProvider,
	getGeoProvider,
};

const DEFAULT_REVERSE_GEO_ENDPOINT = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
const DEFAULT_REVERSE_GEO_TIMEOUT = 3000;
const DEFAULT_REVERSE_GEO_MAX_BYTES = 64 * 1024;
const DEFAULT_SPATIAL_CACHE_SIZE = 1000;

/**
 * Universal geolocation lookup dispatcher.
 * Automatically delegates to custom provider, browser `geoLocation()`, or server `serverGeoLocation()`.
 * When coordinates are resolved, stashes the result in storage with a 24-hour TTL for fast cached lookups.
 *
 * @param opts - Lookup options passed down to environment handler (e.g. `{ refresh: true, key: 'tenant-1', provider }`)
 */
export const geoLookup = async (opts: Record<string, any> = {}): Promise<GeoLookupResult> => {
	const provider = opts.provider ?? getGeoProvider();
	const useCache = opts.refresh !== true;

	if (useCache) {
		const stashed = getStashedGeo({ ...opts, provider });
		if (stashed && isNumber(stashed.latitude) && isNumber(stashed.longitude)) {
			const { latitude, longitude, ...rest } = stashed;
			const cachedRes: GeoLookupResult = {
				...rest,
				status: 'cached',
				lat: latitude,
				lng: longitude,
				latitude,
				longitude,
			};
			const shouldReverse = opts.reverse === true || opts.autoReverse === true;
			if (shouldReverse && (!isText(cachedRes.city) || !isText(cachedRes.country))) {
				try {
					const reversed = await reverseGeocode(cachedRes, provider ? { ...opts, provider } : opts);
					if (reversed) {
						if (!isText(cachedRes.city) && isText(reversed.city)) cachedRes.city = reversed.city;
						if (!isText(cachedRes.country) && isText(reversed.country)) cachedRes.country = reversed.country;
						if (!isText(cachedRes.subdivision) && isText(reversed.subdivision)) cachedRes.subdivision = reversed.subdivision;
						if (!isText(cachedRes.timezone) && isText(reversed.timezone)) cachedRes.timezone = reversed.timezone;
					}
				} catch (err: any) {
					(cachedRes as any).reverseError = err?.message ?? String(err);
				}
			}
			return cachedRes;
		}
	}

	let res: GeoLookupResult | undefined;

	if (provider && isFunction(provider.lookup)) {
		try {
			const providerRes = await provider.lookup(opts);
			if (providerRes) {
				res = providerRes;
				if (providerRes.error && opts.fallback === false)
					return providerRes;
			} else if (opts.fallback === false) {
				return { error: 'Provider returned null and fallback is disabled' };
			}
		} catch (err: any) {
			if (opts.fallback === false)
				return { error: err?.message ?? 'Provider lookup failed' };
		}
	}

	let usedFallback = false;
	if (!res || res.error) {
		if (opts.fallback === false && (provider || res?.error))
			return res && res.error ? res : { error: 'Geolocation resolution failed and fallback is disabled' };

		usedFallback = Boolean(provider);
		if (usedFallback && useCache) {
			const fallbackStashed = getStashedGeo({ ...opts, provider: undefined });
			if (fallbackStashed && isNumber(fallbackStashed.latitude) && isNumber(fallbackStashed.longitude)) {
				const { latitude, longitude, ...rest } = fallbackStashed;
				const cachedRes: GeoLookupResult = {
					...rest,
					status: 'cached',
					lat: latitude,
					lng: longitude,
					latitude,
					longitude,
				};
				const shouldReverse = opts.reverse === true || opts.autoReverse === true;
				if (shouldReverse && (!isText(cachedRes.city) || !isText(cachedRes.country))) {
					try {
						const reverseOpts = provider ? { ...opts, provider } : opts;
						const reversed = await reverseGeocode(cachedRes, reverseOpts);
						if (reversed) {
							if (!isText(cachedRes.city) && isText(reversed.city)) cachedRes.city = reversed.city;
							if (!isText(cachedRes.country) && isText(reversed.country)) cachedRes.country = reversed.country;
							if (!isText(cachedRes.subdivision) && isText(reversed.subdivision)) cachedRes.subdivision = reversed.subdivision;
							if (!isText(cachedRes.timezone) && isText(reversed.timezone)) cachedRes.timezone = reversed.timezone;
						}
					} catch (err: any) {
						(cachedRes as any).reverseError = err?.message ?? String(err);
					}
				}
				return cachedRes;
			}
		}

		const { type } = getContext();
		switch (type) {
			case CONTEXT.Browser: {
				const { geoLocation } = await import('#browser/mapper.library.js');
				const browserRes = await geoLocation(opts as any);
				if (browserRes.error)
					return { error: browserRes.error };

				const lat = browserRes.coords?.latitude;
				const lng = browserRes.coords?.longitude;
				res = { ...browserRes, lat, lng, latitude: lat, longitude: lng };
				break;
			}

			case CONTEXT.WebWorker:
			case CONTEXT.NodeJS:
			case CONTEXT.Deno:
			default: {
				const { serverGeoLocation } = await import('#server/mapper.library.js');
				res = await serverGeoLocation(opts as any);
				break;
			}
		}
	}

	// Stash successfully resolved coordinates with 24-hour TTL
	const rawLat = res.latitude ?? res.lat;
	const rawLng = res.longitude ?? res.lng;
	const coords = normalizeCoords(rawLat, rawLng);
	if (isNullish(res.error) && coords) {
		const sphere = resolveSphere(res.sphere, coords.lat);

		res.lat = coords.lat;
		res.lng = coords.lng;
		res.latitude = coords.lat;
		res.longitude = coords.lng;
		res.sphere = sphere;

		const baseFallbackPayload = usedFallback ? assembleGeoConfig(coords, res) : undefined;
		const shouldReverse = opts.reverse === true || opts.autoReverse === true;
		if (shouldReverse && (!isText(res.city) || !isText(res.country))) {
			const original = res;
			res = {
				...original,
				lat: original.lat,
				lng: original.lng,
				latitude: original.latitude,
				longitude: original.longitude,
				elevation: original.elevation,
				sphere: original.sphere,
				country: original.country,
				subdivision: original.subdivision,
				city: original.city,
				timezone: original.timezone,
			};
			Object.defineProperty(res, $reverseAttempted, { value: true, enumerable: false });
			try {
				const reverseOpts = provider ? { ...opts, provider } : opts;
				const reversed = await reverseGeocode(res, reverseOpts);
				if (reversed) {
					if (!isText(res.city) && isText(reversed.city)) res.city = reversed.city;
					if (!isText(res.country) && isText(reversed.country)) res.country = reversed.country;
					if (!isText(res.subdivision) && isText(reversed.subdivision)) res.subdivision = reversed.subdivision;
					if (!isText(res.timezone) && isText(reversed.timezone)) res.timezone = reversed.timezone;
				}
			} catch (err: any) {
				(res as any).reverseError = err?.message ?? String(err);
				Object.defineProperty(res, $reverseError, { value: err, enumerable: false });
			}
		}

		const stashPayload = usedFallback ? baseFallbackPayload! : assembleGeoConfig(coords, res);
		try {
			const ttl = isNumber(opts.ttl) ? opts.ttl : DEFAULT_GEO_TTL;
			const stashOpts = usedFallback ? { ...opts, provider: undefined } : { ...opts, provider };
			stashGeo(stashPayload, ttl, stashOpts);
		} catch {
			// ignore storage errors
		}
	}

	return res;
};

import { BoundedCache } from '#library/cache.class.js';

let requestModulePromise: Promise<typeof import('./request.library.js')> | null = null;
const getRequestModule = () => {
	if (!requestModulePromise)
		requestModulePromise = import('./request.library.js');
	return requestModulePromise;
};

// Dedicated spatial reverse cache (max 1,000 locations, 24h TTL)
const reverseGeoCache = new BoundedCache<string, GeoConfig>(DEFAULT_SPATIAL_CACHE_SIZE, DEFAULT_GEO_TTL);

/**
 * Validates custom reverse geocoding endpoints: requires HTTPS or local development origin.
 * Endpoints must only be configured with trusted administrative origins and not untrusted input.
 * @internal
 */
const isValidGeoEndpoint = (urlStr: string): boolean => {
	try {
		const parsed = new URL(urlStr);
		return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
	} catch {
		return false;
	}
};

/**
 * Returns the active BoundedCache instance used for spatial reverse geocoding deduplication.
 */
export const getSpatialReverseCache = (): BoundedCache<string, GeoConfig> => reverseGeoCache;

/**
 * Computes a 2-decimal spatial bucket key (~1.1 km resolution) for coordinate caching,
 * partitioned by lookup source, provider identity, or custom endpoint.
 */
export const getSpatialCacheKey = (lat: number, lng: number, sourceOrOpts?: string | Record<string, any>): string => {
	const bucket = `${lat.toFixed(2)},${lng.toFixed(2)}`;
	if (isText(sourceOrOpts))
		return `${bucket}:${sourceOrOpts.trim()}`;

	const activeProvider = getGeoProvider();
	if (isObject(sourceOrOpts)) {
		const hasExplicitProvider = hasOwn(sourceOrOpts, 'provider');
		const provider = hasExplicitProvider ? sourceOrOpts.provider : activeProvider;
		const providerName = provider && isText(provider.name) ? provider.name.trim() : undefined;
		const rawEndpoint = isText(sourceOrOpts.reverseEndpoint ?? sourceOrOpts.reverseGeoEndpoint)
			? (sourceOrOpts.reverseEndpoint ?? sourceOrOpts.reverseGeoEndpoint).trim()
			: undefined;
		const endpoint = rawEndpoint && isValidGeoEndpoint(rawEndpoint) ? rawEndpoint : undefined;
		if (providerName && endpoint) return `${bucket}:${providerName}:${endpoint}`;
		if (providerName) return `${bucket}:${providerName}`;
		if (endpoint) return `${bucket}:${endpoint}`;
	} else if (activeProvider && isText(activeProvider.name)) {
		return `${bucket}:${activeProvider.name.trim()}`;
	}
	return bucket;
};

function extractBigDataCloudTimezone(data: Record<string, any>): string | undefined {
	if (isText(data.ianaTimeZone)) return data.ianaTimeZone.trim();
	const informative = data.localityInfo?.informative;
	if (!Array.isArray(informative)) return undefined;
	const tzEntry = informative.find(
		(entry: any) => isObject(entry) && entry.description === 'time zone' && isText(entry.name),
	);
	return tzEntry ? tzEntry.name.trim() : undefined;
}

function oceanTimezoneFallback(lng: number): string {
	const h = Math.max(-12, Math.min(12, Math.round(lng / 15)));
	return h === 0 ? 'UTC' : `Etc/GMT${h > 0 ? '-' : '+'}${Math.abs(h)}`;
}

const $reverseAttempted = Symbol('tempo.geo.reverseAttempted');
const $reverseError = Symbol('tempo.geo.reverseError');

function applyCoercedOverrides(cached: GeoConfig, coerced: GeoConfig, lat: number, lng: number): GeoConfig {
	return {
		...cached,
		latitude: lat,
		longitude: lng,
		sphere: resolveSphere(cached.sphere, lat),
		elevation: isNumber(cached.elevation) ? cached.elevation : coerced.elevation,
		subdivision: isText(coerced.subdivision) ? coerced.subdivision.trim() : cached.subdivision,
		timezone: isText(coerced.timezone) ? coerced.timezone.trim() : cached.timezone,
	};
}

/**
 * Reverse geocodes coordinates to address or location metadata using the active or provided GeoProvider.
 * Employs 2-decimal spatial deduplication with BoundedCache (24h TTL).
 *
 * @param coords - Coordinate input
 * @param opts - Options including optional provider override and { refresh: true }
 */
export async function reverseGeocode(
	coords: CoordinateInput,
	opts?: Record<string, any>
): Promise<GeoConfig | null> {
	const coerced = coerceGeo(coords);
	if (!coerced || !isNumber(coerced.latitude) || !isNumber(coerced.longitude))
		return null;

	const lat = coerced.latitude;
	const lng = coerced.longitude;
	const key = getSpatialCacheKey(lat, lng, opts);
	const useCache = opts?.refresh !== true;

	let providerResult: GeoConfig | undefined;
	if (useCache) {
		const cached = reverseGeoCache.get(key);
		if (cached) {
			const merged = applyCoercedOverrides(cached, coerced, lat, lng);
			if (opts?.reverse === 'timezone' && !isText(merged.timezone) && opts?.fallback !== false) {
				providerResult = merged;
			} else {
				return merged;
			}
		}
	}

	const hasExplicitProvider = hasOwn(opts, 'provider');
	const provider = hasExplicitProvider ? opts?.provider : getGeoProvider();
	if (!providerResult && provider && isFunction(provider.reverseGeocode)) {
		try {
			const res = await provider.reverseGeocode(coerced, opts);
			if (res && isObject(res)) {
				const result = assembleGeoConfig({ lat, lng }, {
					sphere: res.sphere,
					city: res.city,
					subdivision: isText(coerced.subdivision) ? coerced.subdivision.trim() : res.subdivision,
					country: res.country,
					elevation: isNumber(res.elevation) ? res.elevation : coerced.elevation,
					timezone: isText(coerced.timezone) ? coerced.timezone.trim() : res.timezone,
				});

				const cachePayload = assembleGeoConfig({ lat, lng }, {
					sphere: res.sphere,
					city: res.city,
					subdivision: res.subdivision,
					country: res.country,
					timezone: res.timezone,
				});
				reverseGeoCache.set(key, cachePayload);
				if (opts?.reverse === 'timezone' && !isText(result.timezone) && opts?.fallback !== false) {
					providerResult = result;
				} else {
					return result;
				}
			} else if (opts?.fallback === false) {
				return null;
			}
		} catch (err) {
			if (opts?.fallback === false) throw err;
		}
	} else if (opts?.fallback === false && (provider || hasExplicitProvider)) {
		return null;
	}

	// Default lightweight reverse geocoding via BigDataCloud client API or custom reverseEndpoint
	const rawReverseEndpoint = opts?.reverseEndpoint ?? opts?.reverseGeoEndpoint;
	if (isText(rawReverseEndpoint)) {
		const rawEndpoint = rawReverseEndpoint.trim();
		if (!isValidGeoEndpoint(rawEndpoint))
			return providerResult ?? (opts?.fallback === false ? null : coerced);
	}
	const customEndpoint = isText(rawReverseEndpoint) ? rawReverseEndpoint.trim() : undefined;
	const fallbackKey = getSpatialCacheKey(lat, lng, customEndpoint ?? 'default');

	if (useCache) {
		const cachedFallback = reverseGeoCache.get(fallbackKey);
		if (cachedFallback) {
			const merged = applyCoercedOverrides(cachedFallback, coerced, lat, lng);
			return providerResult
				? {
					...merged,
					...providerResult,
					city: isText(providerResult.city) ? providerResult.city : merged.city,
					country: isText(providerResult.country) ? providerResult.country : merged.country,
					subdivision: isText(providerResult.subdivision) ? providerResult.subdivision : merged.subdivision,
					elevation: isNumber(providerResult.elevation) ? providerResult.elevation : merged.elevation,
					timezone: isText(providerResult.timezone) ? providerResult.timezone : merged.timezone,
				}
				: merged;
		}
	}

	let endpoint: string;
	if (customEndpoint) {
		if (/\{(?:latitude|lat|longitude|lng|lon)\}/i.test(customEndpoint)) {
			endpoint = customEndpoint
				.replace(/\{latitude\}/gi, encodeURIComponent(lat))
				.replace(/\{lat\}/gi, encodeURIComponent(lat))
				.replace(/\{longitude\}/gi, encodeURIComponent(lng))
				.replace(/\{lng\}/gi, encodeURIComponent(lng))
				.replace(/\{lon\}/gi, encodeURIComponent(lng));
		} else {
			const sep = customEndpoint.includes('?') ? '&' : '?';
			endpoint = `${customEndpoint}${sep}latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}`;
		}
	} else {
		endpoint = `${DEFAULT_REVERSE_GEO_ENDPOINT}?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
	}

	try {
		const timeout = isNumber(opts?.timeout) && opts.timeout > 0 ? opts.timeout : DEFAULT_REVERSE_GEO_TIMEOUT;
		const maxBytes = isNumber(opts?.maxBytes) && opts.maxBytes > 0 ? opts.maxBytes : DEFAULT_REVERSE_GEO_MAX_BYTES;
		const { fetchRequest } = await getRequestModule();
		const data = await fetchRequest<Record<string, any>>(
			endpoint,
			{},
			{ timeout, maxBytes }
		);

		if (isObject(data)) {
			const city = isText(data.city)
				? data.city.trim()
				: (isText(data.locality) ? data.locality.trim() : (isText(data.principalSubdivision) ? data.principalSubdivision.trim() : undefined));
			const country = isText(data.countryCode)
				? data.countryCode.trim()
				: (isText(data.countryName) ? data.countryName.trim() : undefined);
			const extractedSubdivision = isText(data.principalSubdivisionCode) ? data.principalSubdivisionCode.trim() : undefined;
			const hasLocality = isText(city) || isText(country) || isText(extractedSubdivision);
			const isBigDataCloudOpenWater = !customEndpoint && isObject(data.localityInfo) && !hasLocality;
			const extractedTimezone = extractBigDataCloudTimezone(data) ?? (isBigDataCloudOpenWater ? oceanTimezoneFallback(lng) : undefined);
			const subdivision = isText(coerced.subdivision) ? coerced.subdivision : extractedSubdivision;
			const timezone = isText(coerced.timezone) ? coerced.timezone : extractedTimezone;

			const result = assembleGeoConfig({ lat, lng }, {
				city: providerResult?.city ?? city,
				subdivision: providerResult?.subdivision ?? subdivision,
				country: providerResult?.country ?? country,
				elevation: providerResult?.elevation ?? coerced.elevation,
				timezone: providerResult?.timezone ?? timezone,
			});

			if (isText(city) || isText(country) || isText(extractedSubdivision) || isText(extractedTimezone)) {
				const cachePayload = assembleGeoConfig({ lat, lng }, {
					city,
					subdivision: extractedSubdivision,
					country,
					timezone: extractedTimezone,
				});
				reverseGeoCache.set(fallbackKey, cachePayload);
			}
			return result;
		}
	} catch {
		// Graceful fallback to raw coerced coordinates on network/offline error
	}

	return providerResult ?? coerced;
}

/**
 * Forward geocodes an address or place query string into coordinates using the active or provided GeoProvider.
 *
 * @param query - Address or place search query
 * @param opts - Options including optional provider override
 */
export async function forwardGeocode(
	query: string,
	opts?: Record<string, any>
): Promise<ResolvedCoordinates | null> {
	const provider = opts?.provider ?? getGeoProvider();

	return (provider && isFunction(provider.forwardGeocode))
		? provider.forwardGeocode(query, opts)
		: null;
}

/**
 * Universal coordinate resolver.
 * Extracts latitude and longitude from input object (instance, config, options),
 * or triggers `geoLookup()` if coordinates are omitted.
 * Supports opt-in reverse lookup (`{ reverse: true }`).
 * Enforces 3-decimal rounding and returns rich metadata when resolved.
 *
 * @param input - Optional object containing coordinate properties
 * @param opts - Fallback geoLookup options if coordinates are missing from input
 */
async function enrichWithReverse(
	base: ResolvedCoordinates,
	effectiveOpts: Record<string, any>
): Promise<ResolvedCoordinates> {
	const reverseMode = effectiveOpts.reverse;
	const wantFullReverse = reverseMode === true || effectiveOpts.autoReverse === true;
	const wantTzOnly = reverseMode === 'timezone';
	if (!wantFullReverse && !wantTzOnly) return base;
	if (!wantFullReverse && wantTzOnly && isText(base.timezone)) return base;
	if (wantFullReverse && isText(base.city) && isText(base.country) && isText(base.subdivision) && isText(base.timezone)) return base;

	let reversed: GeoConfig | null;
	try {
		reversed = await reverseGeocode(base, effectiveOpts);
	} catch (err) {
		if (!wantFullReverse && wantTzOnly) return base;
		throw err;
	}
	if (!reversed) return base;

	return {
		...reversed,
		...base,
		city: isText(base.city) ? base.city : reversed.city,
		subdivision: isText(base.subdivision) ? base.subdivision : reversed.subdivision,
		country: isText(base.country) ? base.country : reversed.country,
		timezone: isText(base.timezone) ? base.timezone : reversed.timezone,
		lat: base.latitude!,
		lng: base.longitude!,
		latitude: base.latitude,
		longitude: base.longitude,
	};
}

export const resolveGeoCoordinates = async (
	input?: CoordinateInput,
	opts: Record<string, any> = {}
): Promise<ResolvedCoordinates | null> => {
	const effectiveOpts = isObject(input)
		? { ...(input as any), ...opts }
		: opts;

	const inputCoerced = coerceGeo(input);
	const optsCoerced = coerceGeo(opts);
	const coerced = (inputCoerced && isNumber(inputCoerced.latitude) && isNumber(inputCoerced.longitude))
		? inputCoerced
		: optsCoerced;
	if (coerced && isNumber(coerced.latitude) && isNumber(coerced.longitude)) {
		return enrichWithReverse({
			...coerced,
			lat: coerced.latitude,
			lng: coerced.longitude,
		}, effectiveOpts);
	}

	const provider = effectiveOpts.provider ?? getGeoProvider();
	const stashed = effectiveOpts.refresh === true ? undefined : getStashedGeo({ ...effectiveOpts, provider });
	if (stashed && isNumber(stashed.latitude) && isNumber(stashed.longitude)) {
		return enrichWithReverse({
			...stashed,
			lat: stashed.latitude,
			lng: stashed.longitude,
		}, effectiveOpts);
	}

	const lookup = await geoLookup(effectiveOpts);
	const coords = normalizeCoords(lookup.lat, lookup.lng);
	if (isNullish(lookup.error) && coords) {
		const sphere = resolveSphere(lookup.sphere, coords.lat);
		const base: ResolvedCoordinates = {
			...assembleGeoConfig(coords, { ...lookup, sphere }),
			lat: coords.lat,
			lng: coords.lng,
			latitude: coords.lat,
			longitude: coords.lng,
			sphere,
		};

		if ((lookup as any)[$reverseAttempted]) {
			if (Object.hasOwn(lookup, $reverseError) && (effectiveOpts.reverse === true || effectiveOpts.autoReverse === true))
				throw (lookup as any)[$reverseError];
			return base;
		}
		return enrichWithReverse(base, effectiveOpts);
	}

	return null;
};



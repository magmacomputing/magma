import { isNullish, isNumber, isString, isSafeKey, isObject, isReference, isPrimitive, isText, isNotNullish, isCallable, isBoolean } from '#library/assertion.library.js';
import { hasKey } from '#library/primitive.library.js';
import { getJsonStorage, setJsonStorage } from '#library/runtime/storage/storage.core.js';
import { evaluate } from '#library/evaluation.library.js';
import { CONTEXT, getContext } from '#library/utility.library.js';

const safeEncodeKey = (val: string): string => {
	try {
		return encodeURIComponent(val);
	} catch {
		return `~u16:${Array.from(val, ch => ch.charCodeAt(0).toString(16).padStart(4, '0')).join('')}`;
	}
};

const hasBrowserStorage = (): boolean =>
	getContext().type === CONTEXT.Browser || Boolean((globalThis as any).window?.document);

/**
 * Supported hemisphere zones including the equatorial band.
 */
export type GeoSphere = 'north' | 'south' | 'equator';

export interface GeoLookupResult {
	lat?: number | undefined;
	lng?: number | undefined;
	latitude?: number | undefined;
	longitude?: number | undefined;
	elevation?: number | undefined;
	sphere?: GeoSphere | string | undefined;
	country?: string | undefined;
	subdivision?: string | undefined;
	city?: string | undefined;
	timezone?: string | undefined;
	status?: string | undefined;
	error?: string | undefined;
	[key: string]: any;
}

/**
 * Standard interface for pluggable geocoding and geolocation providers.
 */
export interface GeoProvider {
	/** Unique identifier or provider name */
	readonly name: string;
	/** Resolves geographic coordinates and location metadata */
	lookup(opts?: Record<string, any>): Promise<GeoLookupResult | null>;
	/** Optional reverse geocoding from coordinates to location details */
	reverseGeocode?(coords: CoordinateInput, opts?: Record<string, any>): Promise<GeoConfig | null>;
	/** Optional forward geocoding from place/address query to coordinates */
	forwardGeocode?(query: string, opts?: Record<string, any>): Promise<ResolvedCoordinates | null>;
}

export interface ResolvedCoordinates extends GeoConfig {
	lat: number;
	lng: number;
	[key: string]: any;
}

export interface GeoOptions {
	/** Latitude coordinate in degrees */
	latitude?: number | undefined;
	/** Latitude coordinate alias in degrees @internal */
	lat?: number | undefined;
	/** Longitude coordinate in degrees */
	longitude?: number | undefined;
	/** Longitude coordinate alias in degrees @internal */
	lng?: number | undefined;
	/** Longitude coordinate alias in degrees @internal */
	lon?: number | undefined;
	/** Longitude coordinate alias in degrees @internal */
	long?: number | undefined;
	/** Altitude / Elevation in meters above sea level */
	elevation?: number | undefined;
	/** Inferred or explicit hemisphere ('north' | 'south' | 'equator') */
	sphere?: GeoSphere | string | undefined;
	/** ISO country code (e.g. 'US', 'AU') */
	country?: string | undefined;
	/** City or locality name */
	city?: string | undefined;
	/** IANA Time Zone ID (e.g. 'Australia/Sydney') */
	timezone?: string | undefined;
	/** Time zone alias @internal */
	tz?: string | undefined;
	/** Custom or future string/number key property */
	[key: string]: any;
	/** Custom symbol key property */
	[key: symbol]: any;
}

export interface GeoConfig {
	/** Latitude coordinate in degrees (-90 to 90) */
	readonly latitude?: number | undefined;
	/** Longitude coordinate in degrees (-180 to 180) */
	readonly longitude?: number | undefined;
	/** Altitude / Elevation in meters above sea level */
	readonly elevation?: number | undefined;
	/** Inferred or explicit hemisphere ('north' | 'south' | 'equator') */
	readonly sphere?: GeoSphere | string | undefined;
	/** ISO country code (e.g. 'US', 'AU') */
	readonly country?: string | undefined;
	/** ISO 3166-2 subdivision code (e.g. 'US-NY', 'AU-NSW') */
	readonly subdivision?: string | undefined;
	/** City or locality name */
	readonly city?: string | undefined;
	/** IANA Time Zone ID (e.g. 'Australia/Sydney') */
	readonly timezone?: string | undefined;
	/** Custom or future string/number key property */
	readonly [key: string]: any;
	/** Custom symbol key property */
	readonly [key: symbol]: any;
}

type MutableGeoConfig = { -readonly [K in keyof GeoConfig]: GeoConfig[K] };

export interface CoordinateInput {
	geo?: GeoOptions | undefined;
	latitude?: number | undefined;
	lat?: number | undefined;
	longitude?: number | undefined;
	lng?: number | undefined;
	lon?: number | undefined;
	long?: number | undefined;
	elevation?: number | undefined;
	sphere?: GeoSphere | string | undefined;
	country?: string | undefined;
	subdivision?: string | undefined;
	city?: string | undefined;
	timezone?: string | undefined;
	tz?: string | undefined;
	config?: Record<string, any> | undefined;
	[key: string]: any;
}

/** @internal */
export const MAP_KEY = '_tempo_geo_';
/** @internal */
export const DEFAULT_GEO_TTL = 24 * 60 * 60 * 1000;

/**
 * Canonical geographic property keys used for property segregation and custom key preservation.
 * @internal
 */
export const GEO_PROPERTIES = [
	'latitude',
	'lat',
	'longitude',
	'lng',
	'lon',
	'long',
	'elevation',
	'sphere',
	'country',
	'subdivision',
	'city',
	'timezone',
	'tz',
] as const;

let activeGeoProvider: GeoProvider | undefined;

/**
 * Sets the active custom geolocation provider gateway.
 *
 * @param provider - GeoProvider implementation or undefined to restore default provider
 */
export function setGeoProvider(provider?: GeoProvider): void {
	activeGeoProvider = provider;
}

/**
 * Gets the currently active custom geolocation provider gateway.
 */
export function getGeoProvider(): GeoProvider | undefined {
	return activeGeoProvider;
}

const parseCoordNumber = (val: any): number => {
	if (isNullish(val) || isBoolean(val)) return NaN;
	if (isString(val)) {
		const trimmed = val.trim();
		return trimmed.length > 0 ? Number(trimmed) : NaN;
	}
	return isNumber(val) ? val : NaN;
};

const normalizeLat = (lat: any, round = true): number | undefined => {
	const n = parseCoordNumber(lat);
	if (!isNumber(n) || n < -90 || n > 90) return undefined;
	return round ? Math.round(n * 1000) / 1000 : n;
};

const normalizeLng = (lng: any, round = true): number | undefined => {
	const n = parseCoordNumber(lng);
	if (!isNumber(n) || n < -180 || n > 180) return undefined;
	return round ? Math.round(n * 1000) / 1000 : n;
};

/** @internal */
export const normalizeCoords = (lat: any, lng: any, round = true): { lat: number; lng: number } | undefined => {
	const nLat = normalizeLat(lat, round);
	const nLng = normalizeLng(lng, round);
	return (isNotNullish(nLat) && isNotNullish(nLng)) ? { lat: nLat, lng: nLng } : undefined;
};

const normalizeElevation = (elevation: any): number | undefined =>
	isNumber(elevation) ? Math.round(elevation * 1000) / 1000 : undefined;

/** @internal */
export const resolveSphere = (sphere?: any, lat?: number): GeoSphere | undefined => {
	if (sphere === 'north' || sphere === 'south' || sphere === 'equator') return sphere;
	if (isNumber(lat)) return lat > 0.001 ? 'north' : (lat < -0.001 ? 'south' : 'equator');
	return undefined;
};

const parseCoordinatePair = (input: any, normalize = true): { lat: number; lng: number } | undefined => {
	if (isString(input) && input.includes(',')) {
		const parts = input.split(',').map((s: string) => s.trim());
		return parts.length >= 2 ? normalizeCoords(parts[0], parts[1], normalize) : undefined;
	}

	return (Array.isArray(input) && input.length >= 2)
		? normalizeCoords(input[0], input[1], normalize)
		: undefined;
};

/** @internal */
export const assembleGeoConfig = (
	coords: { lat: number; lng: number } | { latitude: number; longitude: number },
	meta?: Partial<GeoConfig>,
): GeoConfig => {
	const lat = 'lat' in coords ? coords.lat : coords.latitude!;
	const lng = 'lng' in coords ? coords.lng : coords.longitude!;
	const nLat = normalizeLat(lat);
	const nLng = normalizeLng(lng);
	const sphere = resolveSphere(meta?.sphere, nLat ?? lat);
	const elevation = normalizeElevation(meta?.elevation);

	return {
		latitude: nLat ?? lat,
		longitude: nLng ?? lng,
		...(sphere ? { sphere } : {}),
		...(isText(meta?.city) ? { city: meta.city.trim() } : {}),
		...(isText(meta?.subdivision) ? { subdivision: meta.subdivision.trim() } : {}),
		...(isText(meta?.country) ? { country: meta.country.trim() } : {}),
		...(elevation !== undefined ? { elevation } : {}),
		...(isText(meta?.timezone) ? { timezone: meta.timezone.trim() } : {}),
	};
};

/**
 * Safely extracts custom non-geographic properties from an object.
 * @internal
 */
export const extractCustomProperties = (
	source: any,
	excludedKeys: readonly string[] = GEO_PROPERTIES,
): Record<string, any> => {
	const custom: Record<string, any> = {};
	if (isReference(source)) {
		for (const key of Object.keys(source)) {
			if (isSafeKey(key) && !excludedKeys.includes(key))
				custom[key] = source[key];
		}
		for (const symKey of Object.getOwnPropertySymbols(source)) {
			if (Object.prototype.propertyIsEnumerable.call(source, symKey))
				(custom as Record<PropertyKey, any>)[symKey] = source[symKey];
		}
	}
	return custom;
};

/**
 * Extracts and coerces latitude and longitude from input object (options, config, or instance)
 * into a canonical `{ latitude, longitude, ... }` GeoConfig object.
 *
 * @param input - Optional object containing coordinate or geo properties
 */
export const coerceGeo = (input?: any): GeoConfig | undefined => {
	const pair = parseCoordinatePair(input);
	if (pair)
		return assembleGeoConfig(pair);

	if (isPrimitive(input)) return undefined;

	const geo = input.geo ?? input;
	const cfg = input.config?.geo ?? input.config;

	const lat = evaluate<number>(
		geo?.latitude, geo?.lat,
		input.latitude, input.lat,
		cfg?.latitude, cfg?.lat,
	);

	const lng = evaluate<number>(
		geo?.longitude, geo?.lng, geo?.lon, geo?.long,
		input.longitude, input.lng, input.lon, input.long,
		cfg?.longitude, cfg?.lng, cfg?.lon, cfg?.long,
	);

	const elevation = evaluate<number>(geo?.elevation, input.elevation, cfg?.elevation);
	const sphere = evaluate<GeoSphere>(geo?.sphere, input.sphere, cfg?.sphere);
	const country = evaluate<string>(geo?.country, input.country, cfg?.country);
	const subdivision = evaluate<string>(geo?.subdivision, input.subdivision, cfg?.subdivision);
	const city = evaluate<string>(geo?.city, input.city, cfg?.city);
	const timezone = evaluate<string>(geo?.timezone, geo?.tz, input.timezone, input.tz, cfg?.timezone, cfg?.tz);

	const result: MutableGeoConfig = {};
	const nLat = normalizeLat(lat);
	const nLng = normalizeLng(lng);
	if (nLat !== undefined) result.latitude = nLat;
	if (nLng !== undefined) result.longitude = nLng;
	const nElevation = normalizeElevation(elevation);
	if (nElevation !== undefined) result.elevation = nElevation;

	const resolvedSphere = resolveSphere(sphere, result.latitude);
	if (resolvedSphere) result.sphere = resolvedSphere;

	if (isString(country)) result.country = country;
	if (isString(subdivision)) result.subdivision = subdivision;
	if (isString(city)) result.city = city;
	if (isString(timezone)) result.timezone = timezone;

	const explicitGeo = isReference(input.geo) ? input.geo : (isReference(input.config?.geo) ? input.config.geo : undefined);
	const customKeys = extractCustomProperties(explicitGeo);
	Object.assign(result, customKeys);

	return Reflect.ownKeys(result).length > 0 ? result : undefined;
};

const resolveCacheKey = (keyOrOpts?: string | Record<string, any>): string => {
	if (isText(keyOrOpts)) {
		const encodedKey = safeEncodeKey(keyOrOpts.trim());
		return (activeGeoProvider && isText(activeGeoProvider.name))
			? `${MAP_KEY}:provider:${safeEncodeKey(activeGeoProvider.name)}:${encodedKey}`
			: `${MAP_KEY}:${encodedKey}`;
	}
	if (keyOrOpts && isObject(keyOrOpts)) {
		const provider = Object.hasOwn(keyOrOpts, 'provider')
			? keyOrOpts.provider
			: activeGeoProvider;
		const providerPrefix = provider && isText(provider.name)
			? `provider:${safeEncodeKey(provider.name)}`
			: undefined;
		const k = keyOrOpts.key ?? keyOrOpts.ip ?? keyOrOpts.query;
		if (isText(k)) {
			const trimmedKey = safeEncodeKey(k.trim());
			return providerPrefix
				? `${MAP_KEY}:${providerPrefix}:${trimmedKey}`
				: `${MAP_KEY}:${trimmedKey}`;
		}
		if (providerPrefix)
			return `${MAP_KEY}:${providerPrefix}`;
	} else if (activeGeoProvider && isText(activeGeoProvider.name)) {
		return `${MAP_KEY}:provider:${safeEncodeKey(activeGeoProvider.name)}`;
	}
	return MAP_KEY;
};

/**
 * Synchronously retrieves stashed geolocation from storage or memory cache if present.
 *
 * @param keyOrOpts - Optional tenant key or lookup options containing key/ip
 * @returns Cached GeoConfig or undefined
 */
export const getStashedGeo = (keyOrOpts?: string | Record<string, any>): GeoConfig | undefined => {
	const cacheKey = resolveCacheKey(keyOrOpts);
	try {
		const fromJsonStorage = getJsonStorage<any>(cacheKey);
		const raw = fromJsonStorage ??
			(hasBrowserStorage() && hasKey((globalThis as any)?.localStorage, 'getItem', isCallable)
				? (globalThis as any).localStorage.getItem(cacheKey)
				: undefined);
		if (!raw) return undefined;

		const parsed = isString(raw) && (raw.startsWith('{') || raw.startsWith('['))
			? JSON.parse(raw)
			: raw;

		if (isObject(parsed) && isNumber(parsed._expires) && Date.now() > parsed._expires) {
			if (fromJsonStorage !== undefined) {
				setJsonStorage(cacheKey, undefined);
			} else if (hasBrowserStorage() && hasKey((globalThis as any)?.localStorage, 'removeItem', isCallable)) {
				(globalThis as any).localStorage.removeItem(cacheKey);
			}
			return undefined;
		}

		const pair = parseCoordinatePair(parsed);
		if (pair)
			return assembleGeoConfig(pair);

		if (isObject(parsed)) {
			const topCoords = normalizeCoords(
				parsed.latitude ?? parsed.lat,
				parsed.longitude ?? parsed.lng ?? parsed.lon ?? parsed.long,
			);
			const rawCoords = parsed.geolocation?.coords ?? parsed.coords;
			const coords = topCoords ?? normalizeCoords(
				rawCoords?.latitude ?? rawCoords?.lat,
				rawCoords?.longitude ?? rawCoords?.lng ?? rawCoords?.lon ?? rawCoords?.long,
			);
			if (coords) {
				const elevation = parsed.elevation ?? rawCoords?.elevation;
				const config = assembleGeoConfig(coords, {
					elevation,
					sphere: parsed.sphere,
					country: parsed.country,
					subdivision: parsed.subdivision,
					city: parsed.city,
					timezone: parsed.timezone,
				});
				const custom = extractCustomProperties(parsed);
				delete custom._expires;
				return Object.assign(config, custom);
			}
		}
	} catch {
		// ignore storage access errors
	}
	return undefined;
};

/**
 * Explicitly stashes geolocation coordinates in storage with an optional TTL (default: 24 hours).
 *
 * @param coords - Geolocation coordinates and metadata to stash
 * @param ttl - Time-to-live in milliseconds (default: 24 hours)
 * @param keyOrOpts - Optional tenant key or lookup options containing key/ip
 */
export const stashGeo = (
	coords: GeoConfig,
	ttl = DEFAULT_GEO_TTL,
	keyOrOpts?: string | Record<string, any>,
): void => {
	const cacheKey = resolveCacheKey(keyOrOpts);
	const payload = (isNumber(ttl) && ttl > 0)
		? { ...coords, _expires: Date.now() + ttl }
		: coords;
	setJsonStorage(cacheKey, payload, { ttl });
};

/**
 * Clears stashed geolocation coordinates from storage.
 *
 * @param keyOrOpts - Optional tenant key or lookup options containing key/ip
 */
export const clearStashedGeo = (keyOrOpts?: string | Record<string, any>): void => {
	const cacheKey = resolveCacheKey(keyOrOpts);
	setJsonStorage(cacheKey, undefined);
	try {
		if (hasBrowserStorage() && hasKey((globalThis as any)?.localStorage, 'removeItem', isCallable))
			(globalThis as any).localStorage.removeItem(cacheKey);
	} catch {
		// ignore storage access errors
	}
};

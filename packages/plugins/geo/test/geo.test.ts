import { Tempo } from 'tempo-kit';
import {
	GeoPlugin,
	geoLookup,
	resolveGeoCoordinates,
	coerceGeo,
	serverGeoLocation,
	stashGeo,
	clearStashedGeo,
	getStashedGeo,
	reverseGeocode,
	forwardGeocode,
} from '../src/index.js';
import { getSpatialReverseCache, getSpatialCacheKey } from 'tempo-lib/runtime/mapper.library.js';

describe('Tempo Plugin: Geo', () => {
	beforeAll(() => {
		Tempo.use(GeoPlugin);
	});

	beforeEach(() => {
		clearStashedGeo();
		getSpatialReverseCache().clear();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		clearStashedGeo();
		getSpatialReverseCache().clear();
	});

	describe('Pure functional coordinate utilities', () => {
		it('should coerce various coordinate input formats with 3-decimal precision and sphere inference', () => {
			expect(coerceGeo({ lat: -33.8688, lng: 151.2093 })).toEqual({
				latitude: -33.869,
				longitude: 151.209,
				sphere: 'south',
			});

			expect(coerceGeo({ latitude: 40.7128, longitude: -74.006 })).toEqual({
				latitude: 40.713,
				longitude: -74.006,
				sphere: 'north',
			});

			// Equator boundary band
			expect(coerceGeo({ lat: 0.0005, lng: 100 })).toEqual({
				latitude: 0.001,
				longitude: 100,
				sphere: 'equator',
			});

			expect(coerceGeo(undefined)).toBeUndefined();
			expect(coerceGeo(null)).toBeUndefined();
		});

		it('should resolve coordinates directly from Tempo instance config', async () => {
			const t = new Tempo('2026-06-21T12:00:00Z', {
				geo: { lat: 51.5074, lng: -0.1278 },
			});

			const coords = await resolveGeoCoordinates(t);
			expect(coords).toMatchObject({
				lat: 51.507,
				lng: -0.128,
				sphere: 'north',
			});
		});

		it('should perform mocked server geolocation via serverGeoLocation', async () => {
			const mockPayload = {
				ip: '8.8.8.8',
				success: true,
				lat: 37.4223,
				lon: -122.0848,
				country: 'United States',
				city: 'Mountain View',
				timezone: 'America/Los_Angeles',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockPayload), { status: 200 })
			);

			const result = await serverGeoLocation();
			expect(result.status).toBe('success');
			expect(result.lat).toBe(37.4223);
			expect(result.lng).toBe(-122.0848);
			expect(result.city).toBe('Mountain View');
		});

		it('should perform mocked geoLookup on server with 3-decimal rounding', async () => {
			const mockPayload = {
				ip: '1.1.1.1',
				success: true,
				lat: -33.8688,
				lon: 151.2093,
				country: 'Australia',
				city: 'Sydney',
				timezone: 'Australia/Sydney',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockPayload), { status: 200 })
			);

			const result = await geoLookup();
			expect(result.lat).toBe(-33.869);
			expect(result.lng).toBe(151.209);
			expect(result.sphere).toBe('south');
		});
	});

	describe('Tempo OOP Integration via GeoPlugin', () => {
		it('should attach Tempo.geo namespace with utilities', () => {
			expect(typeof Tempo.geo).toBe('object');
			expect(typeof Tempo.geo.lookup).toBe('function');
			expect(typeof Tempo.geo.resolve).toBe('function');
			expect(typeof Tempo.geo.coerce).toBe('function');
			expect(typeof Tempo.geo.set).toBe('function');
			expect(typeof Tempo.geo.clear).toBe('function');
			expect(typeof Tempo.geo.get).toBe('function');
			expect(typeof Tempo.geo.reverse).toBe('function');
			expect(typeof Tempo.geo.forward).toBe('function');
			expect(typeof Tempo.geo.server).toBe('function');
			expect(typeof Tempo.geo.browser).toBe('function');
			expect(Tempo.geo.current).toBeUndefined();
		});

		it('should ensure Tempo.geo is a locked-down, frozen, non-writable object', () => {
			expect(Object.isFrozen(Tempo.geo)).toBe(true);
			expect(() => {
				(Tempo as any).geo = {};
			}).toThrow();
			expect(() => {
				(Tempo.geo as any).lookup = () => { };
			}).toThrow();
		});

		it('should allow instance method .geoLookup() to resolve coordinates', async () => {
			const t = new Tempo('2026-01-01', {
				geo: { latitude: 35.6762, longitude: 139.6503 },
			});

			const coords = await t.geoLookup();
			expect(coords).toMatchObject({
				lat: 35.676,
				lng: 139.65,
				sphere: 'north',
			});
		});

		it('should allow instance method .geoLocate() to return a new Tempo instance with full context sync', async () => {
			const t = new Tempo('2026-01-01T12:00:00Z');
			expect(t.geo.latitude).toBeUndefined();

			const mockPayload = {
				ip: '1.1.1.1',
				success: true,
				lat: 48.8566,
				lon: 2.3522,
				city: 'Paris',
				country: 'France',
				timezone: 'Europe/Paris',
			};

			vi.spyOn(globalThis, 'fetch').mockImplementation(
				() => Promise.resolve(new Response(JSON.stringify(mockPayload), { status: 200 }))
			);

			const located = await t.geoLocate();
			expect(located).toBeInstanceOf(Tempo);
			expect(located.geo).toBeDefined();
			expect(located.geo.latitude).toBe(48.857);
			expect(located.geo.longitude).toBe(2.352);
			expect(located.geo.city).toBe('Paris');
			expect(located.geo.country).toBe('France');
			expect(located.geo.sphere).toBe('north');
			expect(located.tz).toBe('Europe/Paris');
			expect(located.sphere).toBe('north');
		});

		it('should preserve custom non-geo keys while physical reality (Option B) updates location', async () => {
			const t = new Tempo('2026-01-01', {
				geo: {
					elevation: 150,
					city: 'OldCity',
					customKey: 'customValue',
					venue: 'Harbour',
				} as any,
			});

			const mockPayload = {
				ip: '1.1.1.1',
				success: true,
				lat: -33.8688,
				lon: 151.2093,
				city: 'Sydney',
				country: 'Australia',
				timezone: 'Australia/Sydney',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockPayload), { status: 200 })
			);

			const located = await t.geoLocate();
			expect(located.geo.latitude).toBe(-33.869);
			expect(located.geo.longitude).toBe(151.209);
			expect((located.geo as any)?.elevation).toBe(150);
			expect(located.geo.city).toBe('Sydney'); // Option B: fresh city overwrites OldCity
			expect(located.geo.country).toBe('Australia');
			expect(located.geo.sphere).toBe('south');
			expect((located.geo as any)?.customKey).toBe('customValue'); // Custom non-geo keys preserved
			expect((located.geo as any)?.venue).toBe('Harbour');
			expect(located.tz).toBe('Australia/Sydney');
		});

		it('should allow call-site overrides (Option C) to win over network reality', async () => {
			const t = new Tempo('2026-01-01T12:00:00Z');

			const mockPayload = {
				ip: '8.8.8.8',
				success: true,
				lat: 37.4223,
				lon: -122.0848,
				city: 'Mountain View',
				country: 'United States',
				timezone: 'America/Los_Angeles',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockPayload), { status: 200 })
			);

			// Call-site override: specify custom country and city
			const located = await t.geoLocate({ country: 'GB', city: 'London' });
			expect(located.geo.country).toBe('GB'); // Option C wins
			expect(located.geo.city).toBe('London'); // Option C wins
			expect(located.geo.latitude).toBe(37.422);
			expect(located.geo.longitude).toBe(-122.085);
		});

		it('should support setTimezone: false opt-out to retain original timezone', async () => {
			const t = new Tempo('2026-01-01T12:00:00Z', { timeZone: 'UTC' });

			const mockPayload = {
				ip: '1.1.1.1',
				success: true,
				lat: 35.6762,
				lon: 139.6503,
				city: 'Tokyo',
				country: 'Japan',
				timezone: 'Asia/Tokyo',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockPayload), { status: 200 })
			);

			const located = await t.geoLocate({ setTimezone: false });
			expect(located.tz).toBe('UTC'); // Original tz preserved
			expect(located.geo.latitude).toBe(35.676);
			expect(located.geo.city).toBe('Tokyo');
			expect(located.geo.timezone).toBe('Asia/Tokyo');
		});
	});

	describe('Geo Stashing and Caching with BoundedCache', () => {
		it('should provide set, clear, get, and current on Tempo.geo', () => {
			expect(typeof Tempo.geo.set).toBe('function');
			expect(typeof Tempo.geo.clear).toBe('function');
			expect(typeof Tempo.geo.get).toBe('function');
			Tempo.geo.set({ latitude: -33.8688, longitude: 151.2093, city: 'Sydney' });
			expect(Tempo.geo.current).toEqual({
				latitude: -33.869,
				longitude: 151.209,
				sphere: 'south',
				city: 'Sydney',
			});
			Tempo.geo.clear();
			expect(Tempo.geo.current).toBeUndefined();
		});

		it('should cache geoLookup results and bypass with { refresh: true }', async () => {
			const mockFetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
				Promise.resolve(
					new Response(
						JSON.stringify({
							ip: '1.2.3.4',
							success: true,
							lat: 34.0522,
							lon: -118.2437,
							city: 'Los Angeles',
							country: 'United States',
						}),
						{ status: 200 }
					)
				)
			);

			const first = await geoLookup();
			expect(first.lat).toBe(34.052);
			expect(mockFetch).toHaveBeenCalledTimes(1);

			// Second lookup should be served from BoundedCache (zero network calls)
			const cached = await geoLookup();
			expect(cached.lat).toBe(34.052);
			expect(mockFetch).toHaveBeenCalledTimes(1);

			// Calling with { refresh: true } should bypass cache
			const refreshed = await geoLookup({ refresh: true });
			expect(refreshed.lat).toBe(34.052);
			expect(mockFetch).toHaveBeenCalledTimes(2);
		});

		it('should allow manual stashGeo and clearStashedGeo with multi-tenant isolation', () => {
			stashGeo({ latitude: 51.5074, longitude: -0.1278, city: 'London' }, undefined, 'tenant-uk');
			stashGeo({ latitude: 48.8566, longitude: 2.3522, city: 'Paris' }, undefined, 'tenant-fr');

			expect(getStashedGeo('tenant-uk')).toEqual({
				latitude: 51.507,
				longitude: -0.128,
				sphere: 'north',
				city: 'London',
			});
			expect(getStashedGeo('tenant-fr')).toEqual({
				latitude: 48.857,
				longitude: 2.352,
				sphere: 'north',
				city: 'Paris',
			});

			clearStashedGeo('tenant-uk');
			expect(getStashedGeo('tenant-uk')).toBeUndefined();
			expect(getStashedGeo('tenant-fr')).toBeDefined();
		});

		it('should perform lookup via Tempo.geo.lookup() and update Tempo.geo.current', async () => {
			const mockPayload = {
				ip: '9.9.9.9',
				success: true,
				lat: -37.8136,
				lon: 144.9631,
				city: 'Melbourne',
				country: 'Australia',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockPayload), { status: 200 })
			);

			const result = await Tempo.geo.lookup();
			expect(result.lat).toBe(-37.814);
			expect(result.lng).toBe(144.963);
			expect(result.city).toBe('Melbourne');
			expect(Tempo.geo.current?.city).toBe('Melbourne');
		});
	});

	describe('Reverse Geocoding and 2-Decimal Spatial BoundedCache', () => {
		it('should compute 2-decimal spatial cache keys (~1.1 km resolution)', () => {
			expect(getSpatialCacheKey(37.7749, -122.4194)).toBe('37.77,-122.42');
			expect(getSpatialCacheKey(-33.8688, 151.2093)).toBe('-33.87,151.21');
		});

		it('should deduplicate reverse geocode requests within the same 2-decimal spatial bucket', async () => {
			const mockFetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
				Promise.resolve(
					new Response(
						JSON.stringify({
							city: 'San Francisco',
							countryCode: 'US',
							principalSubdivision: 'California',
						}),
						{ status: 200 }
					)
				)
			);

			// First reverse lookup (37.7749, -122.4194) -> bucket 37.77,-122.42
			const res1 = await reverseGeocode({ lat: 37.7749, lng: -122.4194 });
			expect(mockFetch).toHaveBeenCalledTimes(1);
			expect(res1?.city).toBe('San Francisco');
			expect(res1?.country).toBe('US');

			// Second reverse lookup nearby (37.7710, -122.4180) -> same bucket 37.77,-122.42
			const res2 = await reverseGeocode({ lat: 37.7710, lng: -122.4180 });
			expect(mockFetch).toHaveBeenCalledTimes(1); // Cached!
			expect(res2?.city).toBe('San Francisco');
			expect(res2?.latitude).toBe(37.771);
			expect(res2?.longitude).toBe(-122.418);

			// Calling with { refresh: true } should bypass spatial cache
			const refreshed = await reverseGeocode({ lat: 37.7710, lng: -122.4180 }, { refresh: true });
			expect(mockFetch).toHaveBeenCalledTimes(2);
			expect(refreshed?.city).toBe('San Francisco');
		});

		it('should support opt-in reverse lookup via t.geoLocate({ reverse: true })', async () => {
			const t = new Tempo('2026-06-21T12:00:00Z', {
				geo: { lat: 48.8566, lng: 2.3522 }, // Coordinates provided without city/country
			});

			const mockFetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
				Promise.resolve(
					new Response(
						JSON.stringify({
							city: 'Paris',
							countryCode: 'FR',
						}),
						{ status: 200 }
					)
				)
			);

			const located = await t.geoLocate({ reverse: true });
			expect(mockFetch).toHaveBeenCalledTimes(1);
			expect(located.geo.city).toBe('Paris');
			expect(located.geo.country).toBe('FR');
			expect(located.geo.latitude).toBe(48.857);
			expect(located.geo.longitude).toBe(2.352);
		});

		it('should support polymorphic options in Tempo.geo.resolve({ reverse: true })', async () => {
			const mockFetch = vi.fn();
			vi.stubGlobal(
				'fetch',
				mockFetch.mockImplementation(async () =>
					new Response(
						JSON.stringify({
							city: 'London',
							countryCode: 'GB',
						}),
						{ status: 200 }
					)
				)
			);

			const resolved = await Tempo.geo.resolve({ lat: 51.5074, lng: -0.1278 }, { reverse: true });
			expect(resolved?.city).toBe('London');
			expect(resolved?.country).toBe('GB');

			const resolvedSoloOpts = await Tempo.geo.resolve({ reverse: true, lat: 51.5074, lng: -0.1278 });
			expect(resolvedSoloOpts?.city).toBe('London');
			expect(resolvedSoloOpts?.country).toBe('GB');

			vi.unstubAllGlobals();
		});
	});

	describe('Layout Formatting on Geo-Enabled Instances', () => {
		const sydney = new Tempo('2026-10-24T10:00:00', {
			timeZone: 'Australia/Sydney',
			geo: {
				latitude: -33.8688,
				longitude: 151.2093,
				city: 'sydney',
				country: 'au',
				sphere: 'south',
				elevation: 42,
				timezone: 'Australia/Sydney',
			},
		});

		it('should format geographic layout tokens with modifiers and fallback on geo-enabled instances', () => {
			const formatted = sydney.format('{geo.city:title}, {geo.country:upper} ({geo.sphere}) @ {h12}:{mi} {mer}');
			expect(formatted).toBe('Sydney, AU (south) @ 10:00 am');

			// Missing custom token cleanly returns empty string
			expect(sydney.format('{geo.venue}')).toBe('');
		});

		it('should synchronize cultural locale during t.geoLocate with setLocale options', async () => {
			const event = new Tempo('2026-09-25T10:00:00Z', { locale: 'en-US' });

			const mockSaudiPayload = {
				ip: '82.165.197.1',
				success: true,
				lat: 24.7136,
				lon: 46.6753,
				city: 'Riyadh',
				country: 'SA',
				timezone: 'Asia/Riyadh',
			};

			// 1. Default (regional adaptation): preserves 'en' language, sets 'SA' region -> 'en-SA'
			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockSaudiPayload), { status: 200 })
			);
			const regionalLoc = await event.geoLocate();
			expect(regionalLoc.locale).toBe('en-SA');
			expect(regionalLoc.tz).toBe('Asia/Riyadh');
			expect(regionalLoc.geo.country).toBe('SA');

			// 2. Native mode: converts to primary native locale ('ar-SA')
			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockSaudiPayload), { status: 200 })
			);
			const nativeLoc = await event.geoLocate({ setLocale: 'native' });
			expect(nativeLoc.locale).toBe('ar-SA');

			// 3. Custom BCP 47 string override
			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockSaudiPayload), { status: 200 })
			);
			const customLoc = await event.geoLocate({ setLocale: 'es-SA' });
			expect(customLoc.locale).toBe('es-SA');

			// 4. Opt-out: setLocale: false preserves initial 'en-US'
			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockSaudiPayload), { status: 200 })
			);
			const untouchedLoc = await event.geoLocate({ setLocale: false });
			expect(untouchedLoc.locale).toBe('en-US');

			// 5. Explicit custom locale takes effect even on countryless geo result
			const countrylessPayload = {
				lat: 0,
				lon: 0,
				timezone: 'UTC',
			};
			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(countrylessPayload), { status: 200 })
			);
			const countrylessCustom = await event.geoLocate({ setLocale: 'fr-FR' });
			expect(countrylessCustom.locale).toBe('fr-FR');
		});
	});

	describe('Pluggable Geocoding Provider Gateway', () => {
		afterEach(() => {
			Tempo.geo.setProvider(undefined);
		});

		it('should register and retrieve custom GeoProvider', () => {
			const mockProvider = {
				name: 'mock-provider',
				lookup: vi.fn().mockResolvedValue({ lat: 48.8566, lng: 2.3522, city: 'Paris', country: 'FR' }),
			};

			Tempo.geo.setProvider(mockProvider);
			expect(Tempo.geo.getProvider()).toBe(mockProvider);
			expect(Tempo.geo.getProvider()?.name).toBe('mock-provider');
		});

		it('should delegate lookup to registered custom provider with automatic caching', async () => {
			const mockProvider = {
				name: 'custom-nominatim',
				lookup: vi.fn().mockResolvedValue({
					latitude: 52.5200,
					longitude: 13.4050,
					city: 'Berlin',
					country: 'Germany',
					timezone: 'Europe/Berlin',
				}),
			};

			Tempo.geo.setProvider(mockProvider);

			const result = await Tempo.geo.lookup({ refresh: true });
			expect(mockProvider.lookup).toHaveBeenCalledTimes(1);
			expect(result.latitude).toBe(52.52);
			expect(result.longitude).toBe(13.405);
			expect(result.city).toBe('Berlin');
			expect(result.country).toBe('Germany');

			// Second call should read from stashed cache
			const cached = await Tempo.geo.lookup();
			expect(mockProvider.lookup).toHaveBeenCalledTimes(1); // Cached, not called again
			expect(cached.status).toBe('cached');
			expect(cached.latitude).toBe(52.52);
		});

		it('should support call-site provider override in t.geoLocate()', async () => {
			const customProvider = {
				name: 'callsite-custom',
				lookup: vi.fn().mockResolvedValue({
					lat: 35.6762,
					lng: 139.6503,
					city: 'Tokyo',
					country: 'Japan',
					timezone: 'Asia/Tokyo',
				}),
			};

			const t = new Tempo('2026-06-21T12:00:00Z');
			const located = await t.geoLocate({ provider: customProvider, setLocale: 'native' });

			expect(customProvider.lookup).toHaveBeenCalled();
			expect(located.geo.city).toBe('Tokyo');
			expect(located.geo.latitude).toBe(35.676);
			expect(located.geo.longitude).toBe(139.65);
			expect(located.tz).toBe('Asia/Tokyo');
			expect(located.locale).toBe('ja-JP');
		});

		it('should delegate forward and reverse geocoding to active provider', async () => {
			const mockProvider = {
				name: 'mock-geocoder',
				lookup: vi.fn(),
				reverseGeocode: vi.fn().mockResolvedValue({
					latitude: -33.869,
					longitude: 151.209,
					city: 'Sydney',
					country: 'AU',
				}),
				forwardGeocode: vi.fn().mockResolvedValue({
					lat: 40.713,
					lng: -74.006,
					latitude: 40.713,
					longitude: -74.006,
					city: 'New York',
				}),
			};

			Tempo.geo.setProvider(mockProvider);

			const reverseRes = await Tempo.geo.reverse({ lat: -33.8688, lng: 151.2093 });
			expect(mockProvider.reverseGeocode).toHaveBeenCalled();
			expect(reverseRes?.city).toBe('Sydney');

			const forwardRes = await Tempo.geo.forward('New York, NY');
			expect(mockProvider.forwardGeocode).toHaveBeenCalledWith('New York, NY', expect.any(Object));
			expect(forwardRes?.lat).toBe(40.713);
		});

		it('should fallback gracefully to default lookup if custom provider throws without fallback: false', async () => {
			const failingProvider = {
				name: 'failing-provider',
				lookup: vi.fn().mockRejectedValue(new Error('Rate limit exceeded')),
			};

			Tempo.geo.setProvider(failingProvider);

			const mockFallbackPayload = {
				ip: '1.2.3.4',
				success: true,
				lat: 51.5074,
				lon: -0.1278,
				city: 'London',
				country: 'United Kingdom',
				timezone: 'Europe/London',
			};

			vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
				new Response(JSON.stringify(mockFallbackPayload), { status: 200 })
			);

			const result = await Tempo.geo.lookup({ refresh: true });
			expect(failingProvider.lookup).toHaveBeenCalled();
			expect(result.city).toBe('London');
			expect(result.latitude).toBe(51.507);
		});

		it('should strictly return error when fallback: false is provided on provider failure or null return', async () => {
			const failingProvider = {
				name: 'strict-failing-provider',
				lookup: vi.fn().mockRejectedValue(new Error('Strict error')),
			};

			const fetchSpy = vi.spyOn(globalThis, 'fetch');
			const result = await Tempo.geo.lookup({ provider: failingProvider, fallback: false, refresh: true });
			expect(failingProvider.lookup).toHaveBeenCalled();
			expect(result.error).toBe('Strict error');
			expect(fetchSpy).not.toHaveBeenCalled();

			const nullProvider = {
				name: 'null-provider',
				lookup: vi.fn().mockResolvedValue(null),
			};
			const nullResult = await Tempo.geo.lookup({ provider: nullProvider, fallback: false, refresh: true });
			expect(nullResult.error).toBeDefined();
			expect(fetchSpy).not.toHaveBeenCalled();
		});

		it('should isolate cache entries per provider identity', async () => {
			const providerA = {
				name: 'provider-a',
				lookup: vi.fn().mockResolvedValue({ lat: 10, lng: 20, city: 'CityA' }),
			};
			const providerB = {
				name: 'provider-b',
				lookup: vi.fn().mockResolvedValue({ lat: 30, lng: 40, city: 'CityB' }),
			};

			const resA = await Tempo.geo.lookup({ provider: providerA, refresh: true });
			expect(resA.city).toBe('CityA');

			const resB = await Tempo.geo.lookup({ provider: providerB, refresh: true });
			expect(resB.city).toBe('CityB');

			// Read from cache for providerA
			const cachedA = await Tempo.geo.lookup({ provider: providerA });
			expect(cachedA.city).toBe('CityA');
			expect(cachedA.status).toBe('cached');
			expect(providerA.lookup).toHaveBeenCalledTimes(1);

			// Read from cache for providerB
			const cachedB = await Tempo.geo.lookup({ provider: providerB });
			expect(cachedB.city).toBe('CityB');
			expect(cachedB.status).toBe('cached');
			expect(providerB.lookup).toHaveBeenCalledTimes(1);
		});

		it('should not leak provider or fallback into instance.geo during geoLocate', async () => {
			const mockProvider = {
				name: 'clean-provider',
				lookup: vi.fn().mockResolvedValue({ lat: 50, lng: 10, city: 'Frankfurt' }),
			};

			const t = new Tempo('2026-01-01T00:00:00Z');
			const located = await t.geoLocate({ provider: mockProvider, fallback: false });
			expect(located.geo.provider).toBeUndefined();
			expect(located.geo.fallback).toBeUndefined();
			expect(located.geo.city).toBe('Frankfurt');
		});

		it('resolves timezone and subdivision from BigDataCloud response for explicit coords and shifts timeZone', async () => {
			const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
				ok: true,
				status: 200,
				text: async () => JSON.stringify({
					city: 'New York',
					countryCode: 'US',
					principalSubdivisionCode: 'US-NY',
					localityInfo: {
						informative: [
							{ name: 'North America', description: 'continent in the Americas', order: 1 },
							{ name: 'America/New_York', description: 'time zone', order: 5 },
						],
					},
				}),
			} as any);

			try {
				const t = new Tempo('2026-06-21T12:00:00Z', { timeZone: 'UTC' });
				const located = await t.geoLocate({ lat: 40.7128, lng: -74.006, refresh: true });
				expect(located.geo.timezone).toBe('America/New_York');
				expect(located.geo.subdivision).toBe('US-NY');
				expect(located.geo.sphere).toBe('north');
				expect(located.tz).toBe('America/New_York');
				expect(fetchSpy).toHaveBeenCalledTimes(1);

				// Nearby coordinates hit the 2-decimal BoundedCache without another fetch
				const nearby = await t.geoLocate({ lat: 40.7129, lng: -74.0061 });
				expect(nearby.geo.timezone).toBe('America/New_York');
				expect(nearby.geo.subdivision).toBe('US-NY');
				expect(fetchSpy).toHaveBeenCalledTimes(1);
			} finally {
				fetchSpy.mockRestore();
			}
		});

		it('skips reverse lookup when setTimezone is false or timezone is already provided', async () => {
			const fetchSpy = vi.spyOn(globalThis, 'fetch');
			try {
				const t = new Tempo('2026-06-21T12:00:00Z', { timeZone: 'UTC' });

				const noTzShift = await t.geoLocate({ lat: 40.7128, lng: -74.006, setTimezone: false });
				expect(noTzShift.tz).toBe(t.tz);
				expect(noTzShift.geo.sphere).toBe('north');
				expect(fetchSpy).not.toHaveBeenCalled();

				const explicitTz = await t.geoLocate({ lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney' });
				expect(explicitTz.tz).toBe('Australia/Sydney');
				expect(explicitTz.geo.sphere).toBe('south');
				expect(fetchSpy).not.toHaveBeenCalled();
			} finally {
				fetchSpy.mockRestore();
			}
		});

		it('falls back to inverted-sign Etc/GMT±N for open-ocean coordinates without a land timezone', async () => {
			const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
				ok: true,
				status: 200,
				text: async () => JSON.stringify({ localityInfo: { informative: [] } }),
			} as any);

			try {
				const t = new Tempo('2026-06-21T12:00:00Z', { timeZone: 'UTC' });
				const pacific = await t.geoLocate({ lat: 0, lng: 150.04, refresh: true });
				expect(pacific.geo.timezone).toBe('Etc/GMT-10');
				expect(pacific.tz).toBe('Etc/GMT-10');

				const atlantic = await t.geoLocate({ lat: 0, lng: -75.04, refresh: true });
				expect(atlantic.geo.timezone).toBe('Etc/GMT+5');
				expect(atlantic.tz).toBe('Etc/GMT+5');
			} finally {
				fetchSpy.mockRestore();
			}
		});

		it('uses call-site coordinates over instance coordinates and keeps overrides out of reverseGeoCache', async () => {
			const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any) => {
				const isTokyo = String(url).includes('35.676');
				return {
					ok: true,
					status: 200,
					text: async () => JSON.stringify(
						isTokyo
							? {
								city: 'Tokyo',
								countryCode: 'JP',
								principalSubdivisionCode: 'JP-13',
								localityInfo: { informative: [{ name: 'Asia/Tokyo', description: 'time zone' }] },
							}
							: {
								city: 'New York',
								countryCode: 'US',
								principalSubdivisionCode: 'US-NY',
								localityInfo: { informative: [{ name: 'America/New_York', description: 'time zone' }] },
							},
					),
				} as any;
			});

			try {
				// Instance has NY coords without timezone; call-site passes Tokyo coords -> enriches Tokyo
				const nyInstance = new Tempo('2026-06-21T12:00:00Z', { geo: { lat: 40.7128, lng: -74.006 } });
				const tokyo = await nyInstance.geoLocate({ lat: 35.6762, lng: 139.6503, refresh: true });
				expect(tokyo.tz).toBe('Asia/Tokyo');
				expect(tokyo.geo.subdivision).toBe('JP-13');

				// Instance has NY coords without timezone; explicit timezone option skips reverse lookup
				fetchSpy.mockClear();
				const skipped = await nyInstance.geoLocate({ timezone: 'UTC', refresh: true });
				expect(skipped.tz).toBe('UTC');
				expect(fetchSpy).not.toHaveBeenCalled();

				// Caller override in reverseGeocode does not pollute shared cache for subsequent callers
				await reverseGeocode({ lat: 40.7128, lng: -74.006, timezone: 'Europe/London', subdivision: 'GB-LND' }, { refresh: true });
				const clean = await reverseGeocode({ lat: 40.7128, lng: -74.006 });
				expect(clean?.timezone).toBe('America/New_York');
				expect(clean?.subdivision).toBe('US-NY');
			} finally {
				fetchSpy.mockRestore();
			}
		});
	});
});

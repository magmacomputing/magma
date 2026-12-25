import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { Tempo } from '#tempo/lite';
import { FormatModule } from '#tempo/format';
import { GeoModule } from '#tempo/geo';
import { SandboxModule } from '#tempo/sandbox';
import '#tempo/parse';

Tempo.use([FormatModule, GeoModule, SandboxModule]);

describe('Tempo Core', () => {
	beforeEach(() => {
		Tempo.init()
	})

	describe('Constructor Modes', () => {

		describe("mode: 'auto' (Default)", () => {
			it('should auto-switch to lazy mode if input passes Master Guard', () => {
				const t = new Tempo('2024-01-01');
				expect(t.parse.mode).toBe(Tempo.enums.MODE.Auto);
				expect(t.parse.lazy).toBe(true);
				expect(t.yy).toBe(2024);
				expect(t.yow).toBe(2024);
			});

			it('should fail-fast (strict) if input fails Master Guard', () => {
				// 'Hello World' fails the guard, so it attempts immediate parsing and throws
				expect(() => new Tempo('Hello World')).toThrow(/invalid ISO 8601 string/);
			});
		});

		describe("mode: 'strict'", () => {
			it('should throw immediately on invalid TimeZone', () => {
				// Even with a valid-looking date, 'strict' forces immediate validation of all options
				expect(() => new Tempo('2024-01-01', { mode: Tempo.enums.MODE.Strict, timeZone: 'Invalid/Zone' })).toThrow(/(?:Tempo: Unrecognized time zone Invalid\/Zone|Temporal error: Not a valid time zone string)/i);
			});
		});

		describe("Global strategy overrides", () => {
			it("should throw on invalid input when global mode is 'strict'", () => {
				Tempo.init({ mode: Tempo.enums.MODE.Strict });
				expect(() => new Tempo('Invalid Date')).toThrow();
			});
		});

		describe("mode: 'defer'", () => {
			it('should NOT throw immediately on invalid TimeZone', () => {
				// 'defer' ignores the guard and skips all validation in the constructor
				const t = new Tempo('2024-01-01', { mode: Tempo.enums.MODE.Defer, timeZone: 'Invalid/Zone' });
				expect(t).toBeInstanceOf(Tempo);

				// Throws only on access
				expect(() => t.parse).toThrow();
				expect(() => t.yy).toThrow();
			});

			it('should allow introspection of lazy state with valid configuration', () => {
				const t = new Tempo('2024-01-01', { mode: Tempo.enums.MODE.Defer });
				expect(t.parse.lazy).toBe(true);
			});
		});

		describe("catch: true (Advanced Error Handling)", () => {
			it('should suppress immediate throws in strict mode', () => {
				const t = new Tempo('2024-01-01', { mode: Tempo.enums.MODE.Strict, timeZone: 'Invalid/Zone', catch: true });
				expect(t.isValid).toBe(false);
				expect(t.format('{yyyy}')).toBe('');
			});

			it('should suppress deferred throws in defer mode', () => {
				const t = new Tempo('2024-01-01', { mode: Tempo.enums.MODE.Defer, timeZone: 'Invalid/Zone', catch: true });
				expect(t.isValid).toBe(false);										// Validates on call
				expect(t.format('{yyyy}')).toBe('');
			});
		});
		describe("latitude sphere inference & geo getter", () => {
			it('infers sphere as south when latitude is negative', () => {
				const t = new Tempo('2026-09-02', { geo: { lat: -33.8688, lng: 151.2093 } });
				expect(t.sphere).toBe('south');
				expect(t.geo).toEqual({ latitude: -33.869, longitude: 151.209, sphere: 'south' });
				expect(Object.isFrozen(t.geo)).toBe(true);
			});

			it('infers sphere as north when latitude is positive', () => {
				const t = new Tempo('2026-09-02', { geo: { latitude: 40.7128, longitude: -74.006 } });
				expect(t.sphere).toBe('north');
				expect(t.geo).toEqual({ latitude: 40.713, longitude: -74.006, sphere: 'north' });
			});

			it('infers sphere as equator when latitude is within +/- 0.001', () => {
				const t = new Tempo('2026-09-02', { geo: { lat: 0, lng: 100 } });
				expect(t.sphere).toBe('equator');
				expect(t.geo).toEqual({ latitude: 0, longitude: 100, sphere: 'equator' });
			});

			it('allows explicit sphere to override latitude inference', () => {
				const t = new Tempo('2026-09-02', { geo: { lat: -33.8688, lng: 151.2093 }, sphere: 'north' });
				expect(t.sphere).toBe('north');
			});

			it('infers sphere from global Tempo.init config', () => {
				Tempo.init({ geo: { latitude: -33.8688, longitude: 151.2093 } });
				const t = new Tempo('2026-09-02');
				expect(t.sphere).toBe('south');
				expect(t.geo).toEqual({ latitude: -33.869, longitude: 151.209, sphere: 'south' });
			});

			it('infers sphere from sandbox Tempo.extend config', () => {
				const CustomTempo = Tempo.extend({ geo: { latitude: -33.8688, longitude: 151.2093 } });
				const t = new CustomTempo('2026-09-02');
				expect(t.sphere).toBe('south');
				expect(t.geo).toEqual({ latitude: -33.869, longitude: 151.209, sphere: 'south' });
			});

			it('always returns a frozen non-nullable geo object containing sphere even without coordinates', () => {
				const t = new Tempo('2026-09-02', { timeZone: 'Australia/Sydney' });
				expect(t.geo).toBeDefined();
				expect(typeof t.geo).toBe('object');
				expect(t.geo.sphere).toBe('south');
				expect(t.geo.latitude).toBeUndefined();
				expect(t.geo.longitude).toBeUndefined();
				expect(Object.isFrozen(t.geo)).toBe(true);
			});
		});

		describe('readStore / writeStore RegExp preservation', () => {
			it('round-trips RegExp values in stored options without loading serialize.objectify', () => {
				const key = 'test_regexp_store';
				const longPattern = new RegExp('a'.repeat(513));
				const pctPattern = /^%41$/i;
				Tempo.writeStore({ custom: /foo\s+bar/gi, longPattern, pctPattern } as any, key);
				const restored = Tempo.readStore(key) as any;
				expect(restored.custom).toBeInstanceOf(RegExp);
				expect(restored.custom.source).toBe('foo\\s+bar');
				expect(restored.custom.flags).toBe('gi');
				expect(restored.longPattern).toBeInstanceOf(RegExp);
				expect(restored.longPattern.source.length).toBe(513);
				expect(restored.pctPattern).toBeInstanceOf(RegExp);
				expect(restored.pctPattern.test('%41')).toBe(true);
				expect(restored.pctPattern.test('A')).toBe(false);
				Tempo.writeStore(undefined, key);
			});

			it('round-trips Symbol entries in planner layoutOrder and decodes legacy ~y@@(ymd) strings', () => {
				const key = 'test_symbol_store';
				Tempo.writeStore({ planner: { layoutOrder: [Symbol.for('ymd'), 'iso'] } } as any, key);
				const restored = Tempo.readStore(key) as any;
				expect(restored.planner.layoutOrder).toEqual([Symbol.for('ymd'), 'iso']);
				Tempo.writeStore(undefined, key);
			});
		});

		const hasDist = existsSync(new URL('../../dist/core.index.js', import.meta.url));
		describe.skipIf(!hasDist)('fresh-import pre-seeded discovery', () => {
			const polyfillUrl = pathToFileURL(createRequire(import.meta.url).resolve('@js-temporal/polyfill')).href;
			const runFreshImport = (entry: string, script: string, cwd?: string) => {
				const fullScript = `if (!globalThis.Temporal) { const { Temporal } = await import(${JSON.stringify(polyfillUrl)}); globalThis.Temporal = Temporal; }\n${script.replace('__ENTRY__', entry)}`;
				const out = execFileSync(process.execPath, ['--input-type=module', '-e', fullScript], {
					encoding: 'utf8',
					cwd,
					env: { ...process.env, TZ: 'UTC' },
				});
				return JSON.parse(out.trim());
			};

			it('hydrates discovery.options geo (including 0,0) and runs discovery plugins calling Tempo.extend() on fresh import', () => {
				for (const entry of ['tempo-kit', 'tempo-kit/core']) {
					const res = runFreshImport(entry, `
						globalThis[Symbol.for('$Tempo')] = {
							options: { geo: { lat: -33.8688, lng: 151.2093 } },
							plugins: [{
								name: 'FreshDiscoveryPlugin',
								install(TempoClass) {
									const Sub = TempoClass.extend({ timeZone: 'UTC' });
									globalThis.__freshSubOk = new Sub('2026-09-02').tz === 'UTC';
								},
							}],
						};
						const mod = await import('__ENTRY__');
						const t = new mod.Tempo('2026-09-02');
						console.log(JSON.stringify({ sphere: t.sphere, lat: t.geo.latitude, subOk: globalThis.__freshSubOk }));
					`);
					expect(res).toEqual({ sphere: 'south', lat: -33.869, subOk: true });
				}
			});

			it('handles 0,0 discovery coordinates (equator) and non-UTC timezone fallback on fresh import', () => {
				const zeroRes = runFreshImport('tempo-kit/core', `
					globalThis[Symbol.for('$Tempo')] = { options: { geo: { lat: 0, lng: 0 } } };
					const { Tempo: T } = await import('__ENTRY__');
					const t = new T('2026-09-02');
					console.log(JSON.stringify({ sphere: t.sphere, lat: t.geo.latitude, lng: t.geo.longitude }));
				`);
				expect(zeroRes).toEqual({ sphere: 'equator', lat: 0, lng: 0 });

				const tzRes = runFreshImport('tempo-kit/core', `
					globalThis[Symbol.for('$Tempo')] = { options: { timeZone: 'Australia/Sydney' } };
					const { Tempo: T } = await import('__ENTRY__');
					const t = new T('2026-09-02');
					console.log(JSON.stringify({ sphere: t.sphere }));
				`);
				expect(tzRes).toEqual({ sphere: 'south' });

				const fnRes = runFreshImport('tempo-kit/core', `
					globalThis[Symbol.for('$Tempo')] = { options: () => ({ geo: { lat: -33.8688, lng: 151.2093 } }) };
					const { Tempo: T } = await import('__ENTRY__');
					const t = new T('2026-09-02');
					console.log(JSON.stringify({ sphere: t.sphere, lat: t.geo.latitude, cfgLat: T.config.geo?.latitude }));
				`);
				expect(fnRes).toEqual({ sphere: 'south', lat: -33.869, cfgLat: -33.869 });
			});

			it('preserves synchronous tempo.config.json options when discovery supplies geo coordinates on fresh import', () => {
				const dir = mkdtempSync(join(tmpdir(), 'tempo-geo-sync-'));
				try {
					writeFileSync(join(dir, 'tempo.config.json'), JSON.stringify({ locale: 'fr-FR' }));
					const coreUrl = new URL('../../dist/core.index.js', import.meta.url).href;
					const res = runFreshImport(coreUrl, `
						import { createRequire } from 'node:module';
						globalThis.require = createRequire(import.meta.url);
						globalThis[Symbol.for('$Tempo')] = { options: { geo: { lat: -33.8688, lng: 151.2093 } } };
						const { Tempo: T } = await import('__ENTRY__');
						const t = new T('2026-09-02');
						console.log(JSON.stringify({ locale: t.locale, sphere: t.sphere, lat: t.geo.latitude }));
					`, dir);
					expect(res).toEqual({ locale: 'fr-FR', sphere: 'south', lat: -33.869 });
				} finally {
					rmSync(dir, { recursive: true, force: true });
				}
			});

			it('hydrates string discovery key and installs [plugin, opts] tuples only once', () => {
				for (const entry of ['tempo-kit', 'tempo-kit/core']) {
					const res = runFreshImport(entry, `
						let installs = 0;
						const P = { name: 'SingleInstallPlugin', install() { installs++; } };
						globalThis[Symbol.for('$Tempo')] = {
							options: { discovery: '$Tempo', geo: { lat: -33.8688, lng: 151.2093 } },
							plugins: [[P, { enabled: true }]],
						};
						const mod = await import('__ENTRY__');
						const t = new mod.Tempo('2026-09-02');
						console.log(JSON.stringify({ sphere: t.sphere, lat: t.geo.latitude, installs }));
					`);
					expect(res).toEqual({ sphere: 'south', lat: -33.869, installs: 1 });
				}
			});

			it('hydrates stored $Tempo geo coordinates in fresh browser startup without discovery or stashed geo', () => {
				for (const entry of ['tempo-kit', 'tempo-kit/core']) {
					const res = runFreshImport(entry, `
						const store = { '$Tempo': JSON.stringify({ geo: { lat: -33.8688, lng: 151.2093 } }) };
						globalThis.window = { document: {} };
						globalThis.localStorage = {
							get length() { return Object.keys(store).length; },
							key(i) { return Object.keys(store)[i] ?? null; },
							getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
							setItem(k, v) { store[k] = String(v); },
							removeItem(k) { delete store[k]; },
							clear() { for (const k of Object.keys(store)) delete store[k]; },
						};
						const mod = await import('__ENTRY__');
						const t = new mod.Tempo('2026-09-02');
						console.log(JSON.stringify({ sphere: t.sphere, lat: t.geo.latitude, cfgLat: mod.Tempo.config.geo?.latitude }));
					`);
					expect(res).toEqual({ sphere: 'south', lat: -33.869, cfgLat: -33.869 });
				}
			});

			it('preserves custom terms and plugin options registered with Tempo.use() when GeoModule hydrates stored geo', () => {
				const tempoClassUrl = new URL('../../dist/tempo.class.js', import.meta.url).href;
				const termUtilUrl = new URL('../../dist/plugin/term/term.util.js', import.meta.url).href;
				const termUrl = new URL('../../dist/module/module.term.js', import.meta.url).href;
				const geoUrl = new URL('../../dist/module/module.geo.js', import.meta.url).href;
				const symUrl = new URL('../../dist/support/support.symbol.js', import.meta.url).href;
				const res = runFreshImport(tempoClassUrl, `
					const store = { '$Tempo': JSON.stringify({ geo: { lat: -33.8688, lng: 151.2093 } }) };
					globalThis.window = { document: {} };
					globalThis.localStorage = {
						get length() { return Object.keys(store).length; },
						key(i) { return Object.keys(store)[i] ?? null; },
						getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
						setItem(k, v) { store[k] = String(v); },
						removeItem(k) { delete store[k]; },
						clear() { for (const k of Object.keys(store)) delete store[k]; },
					};
					const { Tempo: T } = await import('__ENTRY__');
					const termUtilMod = await import('${termUtilUrl}');
					const termMod = await import('${termUrl}');
					const symMod = await import('${symUrl}');
					T.use(termMod.TermModule);
					const customTerm = termUtilMod.defineTerm({
						key: 'solsticeTest',
						scope: 'solsticeTest',
						define() {
							return 'ok';
						},
					});
					const seenDuringInstall = [];
					const optsPlugin = {
						name: 'OptsReaderPlugin',
						options: { Logger: { enabled: false } },
						install(TempoClass, opts) {
							const hasTerm = TempoClass[symMod.$Internal]().pluginsDb.terms.some((term) => term.key === 'solsticeTest');
							seenDuringInstall.push({ opts, hasTerm });
						},
					};
					T.use(customTerm);
					T.use(optsPlugin);
					const geoMod = await import('${geoUrl}');
					T.use(geoMod.GeoModule);
					const terms = T[symMod.$Internal]().pluginsDb.terms;
					console.log(JSON.stringify({
						hasTerm: terms.some((term) => term.key === 'solsticeTest'),
						seenDuringInstall,
						lat: T.config.geo?.latitude,
					}));
				`);
				expect(res).toEqual({
					hasTerm: true,
					seenDuringInstall: [
						{ opts: { Logger: { enabled: false } }, hasTerm: true },
						{ opts: { Logger: { enabled: false } }, hasTerm: true },
					],
					lat: -33.869,
				});
			});
		});
	});
});

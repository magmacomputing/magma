import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Tempo } from '#tempo/lite';

describe('Tempo Lite (tempo-kit/lite)', () => {
	it('supports bare instantiation and getters without optional modules', () => {
		const now = new Tempo();
		expect(now.isValid).toBe(true);

		const options: Tempo.Options = { timeZone: 'UTC' };
		const dt: Tempo.DateTime = '2026-09-02T12:30:45Z';
		const unit: Tempo.Unit = 'day';
		expect(unit).toBe('day');

		const optsOnly = new Tempo(options);
		expect(optsOnly.isValid).toBe(true);
		expect(optsOnly.tz).toBe('UTC');

		const iso = new Tempo(dt, options);
		expect(iso.isValid).toBe(true);
		expect(iso.iso).toBe('2026-09-02T12:30:45Z');
		expect(iso.ts).toBe(1788352245000);
		expect(iso.toString()).toBe('2026-09-02T12:30:45');
		expect(iso.toDateTime().year).toBe(2026);

		const zoned = new Tempo('2026-09-02T12:30:45[Australia/Sydney]');
		expect(zoned.tz).toBe('Australia/Sydney');
		expect(zoned.hh).toBe(12);
		expect(zoned.mi).toBe(30);

		const sydneyZ = new Tempo('2026-09-02T12:30:45Z', { timeZone: 'Australia/Sydney' });
		const sydneyOffset = new Tempo('2026-09-02T12:30:45+00:00', { timeZone: 'Australia/Sydney' });
		expect(sydneyZ.iso).toBe('2026-09-02T12:30:45Z');
		expect(sydneyOffset.iso).toBe('2026-09-02T12:30:45Z');
	});

	const hasDist = existsSync(new URL('../../dist/lite.index.js', import.meta.url));
	describe.skipIf(!hasDist)('fresh-import isolation & selective opt-in', () => {
		const polyfillUrl = pathToFileURL(createRequire(import.meta.url).resolve('@js-temporal/polyfill')).href;
		const runFresh = (script: string) => {
			const fullScript = `if (!globalThis.Temporal) { const { Temporal } = await import(${JSON.stringify(polyfillUrl)}); globalThis.Temporal = Temporal; }\n${script}`;
			const out = execFileSync(process.execPath, ['--input-type=module', '-e', fullScript], {
				encoding: 'utf8',
				env: { ...process.env, TZ: 'UTC' },
			});
			return JSON.parse(out.trim());
		};

		it('registers only Tempo with zero optional modules on import', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime } = await import('tempo-kit/support');
				const { Interval } = await import('tempo-kit/interval');
				const t = new Tempo('2026-09-02T00:00:00Z');
				console.log(JSON.stringify({
					iso: t.iso,
					hasIntervalOnLite: Boolean(Tempo.Interval),
					hasStandaloneInterval: typeof Interval === 'function',
					modules: Object.keys(getRuntime().modules).filter(k => !k.startsWith('$')),
				}));
			`);
			expect(res).toEqual({
				iso: '2026-09-02T00:00:00Z',
				hasIntervalOnLite: false,
				hasStandaloneInterval: true,
				modules: ['Tempo'],
			});
		});

		it('throws actionable errors when calling guarded APIs without their opt-in modules', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { defineTerm } = await import('tempo-kit/term');
				const errors = {};
				try { Tempo.extend(); } catch (e) { errors.extend = e.message; }
				try { await Tempo.bootstrap(); } catch (e) { errors.bootstrap = e.message; }
				try { Tempo.use(defineTerm({ key: 't1', scope: 't1', define: () => [] })); } catch (e) { errors.term = e.message; }
				console.log(JSON.stringify(errors));
			`);
			expect(res.extend).toContain('SandboxModule');
			expect(res.bootstrap).toContain('ConfigModule');
			expect(res.term).toContain('TermModule');
		});

		it('supports selective opt-in for FormatModule, ParseModule, MutateModule, and DurationModule', () => {
			const fmtRes = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { FormatModule } = await import('tempo-kit/format');
				Tempo.use(FormatModule);
				console.log(JSON.stringify({ formatted: new Tempo('2026-09-02T12:00:00Z').format('{yyyy}-{mm}-{dd}') }));
			`);
			expect(fmtRes.formatted).toBe('2026-09-02');

			const parseRes = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { ParseModule } = await import('tempo-kit/parse');
				Tempo.use(ParseModule);
				console.log(JSON.stringify({ iso: Tempo.from('2026-09-02').iso }));
			`);
			expect(parseRes.iso).toBe('2026-09-02T00:00:00Z');

			const mutateRes = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { MutateModule } = await import('tempo-kit/mutate');
				Tempo.use(MutateModule);
				console.log(JSON.stringify({ iso: new Tempo('2026-09-02T00:00:00Z').add({ days: 2 }).iso }));
			`);
			expect(mutateRes.iso).toBe('2026-09-04T00:00:00Z');

			const durRes = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { DurationModule } = await import('tempo-kit/duration');
				Tempo.use(DurationModule);
				console.log(JSON.stringify({ days: new Tempo('2026-09-02T00:00:00Z').until('2026-09-05T00:00:00Z', 'days') }));
			`);
			expect(durRes.days).toBe(3);
		});

		it('supports selective opt-in for SandboxModule, GeoModule, TermModule, and ConfigModule', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { SandboxModule } = await import('tempo-kit/sandbox');
				const { GeoModule } = await import('tempo-kit/geo');
				const { TermModule } = await import('tempo-kit/module/term');
				const { ConfigModule } = await import('tempo-kit/module/config');
				const { defineTerm } = await import('tempo-kit/term');
				Tempo.use(SandboxModule, GeoModule, TermModule, ConfigModule);
				const Sub = Tempo.extend({ geo: { lat: -33.8688, lng: 151.2093 } });
				const t = new Sub('2026-09-02T00:00:00Z');
				const custom = defineTerm({ key: 'sprint', scope: 'sprint', define: () => [{ name: 's1', start: '09-01', end: '09-14' }] });
				Tempo.use(custom);
				const cfg = await Tempo.bootstrap();
				console.log(JSON.stringify({
					sphere: t.sphere,
					lat: t.geo.latitude,
					hasCfg: Boolean(cfg),
				}));
			`);
			expect(res).toEqual({
				sphere: 'south',
				lat: -33.869,
				hasCfg: true,
			});
		});

		it('preserves tempo-kit/core backwards-compatibility parity with all 4 default modules', () => {
			const res = runFresh(`
				await import('tempo-kit/core');
				const { getRuntime } = await import('tempo-kit/support');
				const modules = Object.keys(getRuntime().modules).filter(k => !k.startsWith('$')).sort();
				console.log(JSON.stringify({ modules }));
			`);
			expect(res.modules).toEqual(['ConfigModule', 'GeoModule', 'Interval', 'SandboxModule', 'Tempo', 'TermModule']);
		});

		it('defers pre-seeded discovery terms until TermModule is registered', () => {
			const res = runFresh(`
				globalThis[Symbol.for('$Tempo')] = {
					terms: [{ key: 'sprint', scope: 'sprint', define: () => [{ key: 's1', month: 9 }] }]
				};
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime } = await import('tempo-kit/support');
				const pendingBefore = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				const { TermModule } = await import('tempo-kit/module/term');
				Tempo.use(TermModule);
				const pendingAfter = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				const t = new Tempo('2026-09-05T00:00:00Z');
				console.log(JSON.stringify({ pendingBefore, pendingAfter, sprint: t.term.sprint ?? null }));
			`);
			expect(res).toEqual({
				pendingBefore: 1,
				pendingAfter: 0,
				sprint: 's1',
			});
		});

		it('replays deferred global discovery terms on root Tempo even when TermModule is first installed via a sandbox', () => {
			const res = runFresh(`
				globalThis[Symbol.for('$Tempo')] = {
					terms: [{ key: 'sprint', scope: 'sprint', define: () => [{ key: 's1', month: 9 }] }]
				};
				const { Tempo } = await import('tempo-kit/lite');
				const { SandboxModule } = await import('tempo-kit/sandbox');
				const { TermModule } = await import('tempo-kit/module/term');
				Tempo.use(SandboxModule);
				const Sub = Tempo.extend({});
				Sub.use(TermModule);
				const globalTempo = new Tempo('2026-09-05T00:00:00Z');
				console.log(JSON.stringify({ sprint: globalTempo.term.sprint ?? null }));
			`);
			expect(res).toEqual({ sprint: 's1' });
		});

		it('does not defer explicit non-term plugins that happen to have key and define()', () => {
			const res = runFresh(`
				let installed = false;
				globalThis[Symbol.for('$Tempo')] = {
					plugins: [{
						type: 'plugin',
						key: 'custom',
						define: () => [],
						install() { installed = true; }
					}]
				};
				await import('tempo-kit/lite');
				const { getRuntime } = await import('tempo-kit/support');
				const pendingAfter = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				console.log(JSON.stringify({ installed, pendingAfter }));
			`);
			expect(res).toEqual({ installed: true, pendingAfter: 0 });
		});

		it('defers callable term plugins until TermModule is registered', () => {
			const res = runFresh(`
				const callableTerm = Object.assign(() => {}, {
					key: 'sprint',
					scope: 'sprint',
					define: () => [{ key: 's1', month: 9 }]
				});
				globalThis[Symbol.for('$Tempo')] = { terms: [callableTerm] };
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime } = await import('tempo-kit/support');
				const pendingBefore = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				const { TermModule } = await import('tempo-kit/module/term');
				Tempo.use(TermModule);
				const pendingAfter = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				const t = new Tempo('2026-09-05T00:00:00Z');
				console.log(JSON.stringify({ pendingBefore, pendingAfter, sprint: t.term.sprint ?? null }));
			`);
			expect(res).toEqual({ pendingBefore: 1, pendingAfter: 0, sprint: 's1' });
		});

		it('does not reserve termMap key or options when Tempo.use(term) rejects without TermModule', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const termA = { key: 'sprint', scope: 'sprint', define: () => [{ key: 'a1', month: 9 }] };
				const termB = { key: 'sprint', scope: 'sprint', define: () => [{ key: 'b1', month: 9 }] };
				let threw = false;
				try { Tempo.use([termA, { marker: 'A' }]); } catch { threw = true; }
				const { TermModule } = await import('tempo-kit/module/term');
				Tempo.use(TermModule, termB);
				const t = new Tempo('2026-09-05T00:00:00Z');
				console.log(JSON.stringify({ threw, sprint: t.term.sprint ?? null, opts: (Tempo).config?.pluginOptions?.sprint ?? null }));
			`);
			expect(res).toEqual({ threw: true, sprint: 'b1', opts: null });
		});

		it('preserves failed and unattempted pending entries in the active queue when drainPendingAutoInstalls throws', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime, drainPendingAutoInstalls } = await import('tempo-kit/support');
				const replacer = { install() { Tempo.init(); } };
				const bad = { install() { throw new Error('boom'); } };
				const validTerm = { key: 'sprint', scope: 'sprint', define: () => [{ key: 's1', month: 9 }] };
				getRuntime().modules['$pendingAutoInstalls'] = [replacer, bad, validTerm];
				let threw = false;
				try { drainPendingAutoInstalls(Tempo); } catch { threw = true; }
				const pendingCount = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				console.log(JSON.stringify({ threw, pendingCount }));
			`);
			expect(res).toEqual({ threw: true, pendingCount: 2 });
		});

		it('does not restore stale pending entries after discovery source changes during drain', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime, drainPendingAutoInstalls } = await import('tempo-kit/support');
				const rt = getRuntime();
				rt.modules['$pendingAutoInstallsSource'] = 'sourceA';
				const switchAndThrow = { install() { Tempo.init({ discovery: 'sourceB' }); throw new Error('boom'); } };
				const tail = { key: 'tail', scope: 'tail', define: () => [] };
				rt.modules['$pendingAutoInstalls'] = [switchAndThrow, tail];
				let threw = false;
				try { drainPendingAutoInstalls(Tempo); } catch { threw = true; }
				console.log(JSON.stringify({ threw, pendingCount: rt.modules['$pendingAutoInstalls']?.length ?? 0 }));
			`);
			expect(res).toEqual({ threw: true, pendingCount: 0 });
		});

		it('preserves sandbox target when deferring a sandbox term during Tempo.init', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { SandboxModule } = await import('tempo-kit/sandbox');
				Tempo.use(SandboxModule);
				const Sub = Tempo.extend({});
				const term = { key: 'sprint', scope: 'sprint', define: () => [{ key: 'sub1', month: 9 }] };
				Tempo.init({ plugins: [{ install() { Sub.use(term); } }] });
				const { TermModule } = await import('tempo-kit/module/term');
				Tempo.use(TermModule);
				const subTempo = new Sub('2026-09-05T00:00:00Z');
				const rootTempo = new Tempo('2026-09-05T00:00:00Z');
				let rootThrew = false;
				try { void rootTempo.term.sprint; } catch { rootThrew = true; }
				console.log(JSON.stringify({
					subSprint: subTempo.term.sprint ?? null,
					rootThrew
				}));
			`);
			expect(res).toEqual({ subSprint: 'sub1', rootThrew: true });
		});

		it('stops draining remaining entries when a queued plugin changes discovery source', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime, drainPendingAutoInstalls } = await import('tempo-kit/support');
				const rt = getRuntime();
				rt.modules['$pendingAutoInstallsSource'] = 'sourceA';
				let tailRan = false;
				const switchSource = { install() { Tempo.init({ discovery: 'sourceB' }); } };
				const tail = { install() { tailRan = true; } };
				rt.modules['$pendingAutoInstalls'] = [switchSource, tail];
				drainPendingAutoInstalls(Tempo);
				console.log(JSON.stringify({ tailRan }));
			`);
			expect(res).toEqual({ tailRan: false });
		});

		it('flattens nested mixed plugin/term arrays during deferred Lite drain', () => {
			const res = runFresh(`
				const { Tempo } = await import('tempo-kit/lite');
				const { getRuntime, drainPendingAutoInstalls } = await import('tempo-kit/support');
				let regularRan = false;
				let otherRan = false;
				const regular = { install() { regularRan = true; } };
				const other = { install() { otherRan = true; } };
				const term = { key: 'sprint', scope: 'sprint', define: () => [{ key: 'n1', month: 9 }] };
				getRuntime().modules['$pendingAutoInstalls'] = [[regular, term], other];
				drainPendingAutoInstalls(Tempo, { deferTerms: true });
				const pendingMid = getRuntime().modules['$pendingAutoInstalls']?.length ?? 0;
				const { TermModule } = await import('tempo-kit/module/term');
				Tempo.use(TermModule);
				const t = new Tempo('2026-09-05T00:00:00Z');
				console.log(JSON.stringify({ regularRan, otherRan, pendingMid, sprint: t.term.sprint ?? null }));
			`);
			expect(res).toEqual({ regularRan: true, otherRan: true, pendingMid: 1, sprint: 'n1' });
		});
	});
});

import { Tempo, TermsModule } from '#tempo';
import { TermModule } from '../../src/module/module.term.js';
import { defineTerm } from '#tempo/plugin/term/term.util.js';
import { getRuntime } from '#tempo/support';

describe('defineTerm bootstrap guard (esm.sh pre-import order)', () => {
	afterEach(() => {
		if (!Tempo.hasModule('TermModule'))
			Tempo.use(TermModule);
		Tempo.init();
	});

	it('queues term definitions into $pendingAutoInstalls when TermModule is not yet installed, then drains on TermModule install', () => {
		const rt = getRuntime();
		const savedTermMod = rt.modules['TermModule'];
		Tempo.unloadModule('TermModule');
		rt.modules['$startupHydrating'] = false;

		try {
			const PreImportedTerm = defineTerm({
				key: 'guardTest',
				scope: 'guardTest',
				description: 'Pre-import bootstrap guard test term',
				define() {
					return 'ok';
				},
			});

			const pending = rt.modules['$pendingAutoInstalls'];
			expect(Array.isArray(pending)).toBe(true);
			expect(pending).toContain(PreImportedTerm);

			// Installing TermModule drains queued terms automatically
			Tempo.use(TermModule);
			expect((new Tempo() as any).term.guardTest).toBe('ok');
		} finally {
			if (!rt.modules['TermModule'] && savedTermMod)
				rt.modules['TermModule'] = savedTermMod;
		}
	});

	it('still throws when calling Tempo.use(term) directly without TermModule', () => {
		Tempo.unloadModule('TermModule');

		const DirectTerm = {
			key: 'directGuardTest',
			define() {
				return 'ok';
			},
			[Symbol.for('tempo-kit/plugin/type')]: 'term',
		};

		expect(() => Tempo.use(DirectTerm as any)).toThrow(
			'TermPlugin registration requires TermModule. Register it via Tempo.use(TermModule) or import from "tempo-kit".'
		);
	});

	it('ensures TermsModule installs TermModule first when TermModule is not yet registered', () => {
		Tempo.unloadModule('TermModule');
		Tempo.unloadModule('TermsModule');

		expect(() => Tempo.use(TermsModule)).not.toThrow();
		expect(Tempo.hasModule('TermModule')).toBe(true);
		expect(Tempo.hasModule('TermsModule')).toBe(true);
	});
});

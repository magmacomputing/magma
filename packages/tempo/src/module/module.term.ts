import { getRuntime } from '#tempo/support';
import { getTermRange, registerTerm } from '../plugin/term/term.util.js';
import { defineModule } from '../plugin/plugin.util.js';

/**
 * TermModule enables runtime registration and range evaluation for Term plugins
 * (`Tempo.use(TermPlugin)` and `t.term.*`).
 */
export const TermModule = defineModule({
	/** Module name identifier */
	name: 'TermModule',
	/** Installs the term engine hooks into the Tempo runtime */
	install() {
		getRuntime().modules['TermModule'] = { getTermRange, registerTerm };
	},
});

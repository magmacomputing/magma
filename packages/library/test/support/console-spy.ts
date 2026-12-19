const CONSOLE_METHODS = ['error', 'warn', 'debug', 'log', 'info', 'trace'] as const;
type ConsoleMethod = typeof CONSOLE_METHODS[number];
type ConsoleSpies = Record<ConsoleMethod, ReturnType<typeof vi.fn<(...data: any[]) => void>>>;

const SPIES_KEY = Symbol.for('tempo.test.consoleSpies');
const WARNING_FILTER_KEY = Symbol.for('tempo.test.warningFilterInstalled');

// Filter only Node's experimental localStorage warning without hiding real deprecation or memory leak warnings
if (typeof process !== 'undefined' && process.on && !(globalThis as any)[WARNING_FILTER_KEY]) {
	(globalThis as any)[WARNING_FILTER_KEY] = true;
	const existingWarningListeners = process.listeners('warning');
	process.removeAllListeners('warning');
	process.on('warning', (warning) => {
		if (warning.name === 'ExperimentalWarning' && warning.message.includes('localStorage')) return;
		if (existingWarningListeners.length > 0) {
			existingWarningListeners.forEach((listener) => listener(warning));
		} else {
			console.warn(`[${warning.name}] ${warning.message}`);
		}
	});
}

function getOrCreateSpies(): ConsoleSpies {
	const existing = (globalThis as any)[SPIES_KEY] as ConsoleSpies | undefined;
	if (existing) {
		for (const method of CONSOLE_METHODS) {
			if (console[method] !== existing[method]) {
				console[method] = existing[method];
			}
		}
		return existing;
	}

	const created = {} as ConsoleSpies;
	for (const method of CONSOLE_METHODS) {
		const fn = vi.fn();
		created[method] = fn;
		console[method] = fn;
	}
	(globalThis as any)[SPIES_KEY] = created;
	return created;
}

// Named spies for each console method — single worker-wide instance shared across all Vitest projects.
// Uses vi.fn() rather than vi.spyOn() so vi.restoreAllMocks() in individual tests cannot detach them.
export const spies: ConsoleSpies = getOrCreateSpies();

beforeEach(() => {
	getOrCreateSpies();
	for (const method of CONSOLE_METHODS) {
		spies[method].mockClear();
	}
});

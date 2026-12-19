import { Logger, isLogger, LOG, parseLogLevel } from '#library/logger.class.js';
import { sym } from '#library/symbol.library.js';
import { spies } from '../../support/console-spy.js';

describe('Logger Class', () => {
	it('identifies as an authentic Logger via @Branded', () => {
		const logger = new Logger('Test');
		expect(Logger.isLogger(logger)).toBe(true);
		expect(isLogger(logger)).toBe(true);
		expect(logger instanceof Logger).toBe(true);
		expect(Object.prototype.toString.call(logger)).toBe('[object Logger]');

		const spoofed = { [Symbol.toStringTag]: 'Logger' };
		expect(Logger.isLogger(spoofed)).toBe(false);
		expect(isLogger(spoofed)).toBe(false);
		expect(spoofed instanceof Logger).toBe(false);
	});

	it('should parse log levels correctly', () => {
		expect(parseLogLevel('trace')).toBe(LOG.Trace);
		expect(parseLogLevel('error')).toBe(LOG.Error);
		expect(parseLogLevel(undefined, LOG.Warn)).toBe(LOG.Warn);
		expect(parseLogLevel(LOG.Debug)).toBe(LOG.Debug);
	});

	it('should format namespace correctly', () => {
		const logger = new Logger('Test');
		logger.info('Hello');
		expect(spies.info).toHaveBeenCalledWith('[Test] Hello');
	});

	it('should respect default level boundaries', () => {
		const logger = new Logger('Test', LOG.Warn);
		logger.info('Should not print');
		logger.error('Should print');
		expect(spies.info).not.toHaveBeenCalled();
		expect(spies.error).toHaveBeenCalledWith('[Test] Should print');
	});

	it('should respect inline config overrides', () => {
		const logger = new Logger('Test', LOG.Error);
		// Normally debug wouldn't print on Error level, but we override it via config
		const config = { [sym.$LogConfig]: true, debug: 'trace' };
		logger.debug(config, 'Inline debug');
		expect(spies.debug).toHaveBeenCalledWith('[Test] Inline debug');
	});

	it('should suppress output when silent is true', () => {
		const logger = new Logger('Test', LOG.Trace);
		const config = { [sym.$LogConfig]: true, silent: true };
		logger.error(config, 'Fatal error');
		expect(spies.error).not.toHaveBeenCalled();
	});
});

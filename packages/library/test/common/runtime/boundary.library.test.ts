import { raise } from '#library/boundary.library.js';
import { spies } from '../../support/console-spy.js';

describe('Boundary Library', () => {
	let mockLogger: any;

	beforeEach(() => {
		mockLogger = { error: vi.fn() };
	});

	it('should throw immediately if no catch is specified', () => {
		expect(() => raise('Test Exception')).toThrow('Test Exception');
		expect(spies.error).toHaveBeenCalledWith('[Boundary]', expect.any(Error));
	});

	it('should log to custom logger if provided', () => {
		expect(() => raise('Test Exception', { logger: mockLogger })).toThrow('Test Exception');
		expect(mockLogger.error).toHaveBeenCalledWith(expect.any(Error));
		expect(spies.error).not.toHaveBeenCalled();
	});

	it('should swallow the error if catch is true', () => {
		expect(() => raise('Handled Exception', { catch: true })).not.toThrow();
		expect(spies.error).toHaveBeenCalledWith('[Boundary]', expect.any(Error));
	});

	it('should completely suppress output if silent is true', () => {
		expect(() => raise('Silent Exception', { catch: true, silent: true })).not.toThrow();
		expect(spies.error).not.toHaveBeenCalled();
		expect(mockLogger.error).not.toHaveBeenCalled();
	});
});

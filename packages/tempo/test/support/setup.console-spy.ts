import { resetRuntime } from '#tempo/support/support.runtime.js';
export { spies } from '../../../library/test/support/console-spy.js';

beforeEach(() => {
	resetRuntime();
});

afterEach(() => {
	resetRuntime();
});

import { Tempo } from 'tempo-kit';
import { evaluateDatePlan } from '../src/core/plan.js';
import { initAI, parseAI, extractAI } from '../src/index.js';

describe('Neuro-Symbolic Date Plan Evaluator (evaluateDatePlan & parseAI)', () => {
	const anchor = new Tempo('2026-12-03T10:00:00', { timeZone: 'Australia/Sydney', locale: 'en-AU' });

	it('resolves "Friday before Melbourne Cup next year" deterministically to Fri 2027-10-29', () => {
		const iso = evaluateDatePlan({
			base: { year: 2027, month: 11, weekday: 2, nth: 1 },
			steps: [{ op: 'weekday', weekday: 5, direction: '<' }],
		}, anchor, 'day');

		expect(iso).toBe('2027-10-29T00:00:00');
		const resolved = new Tempo(iso!, { timeZone: 'Australia/Sydney' });
		expect(resolved.dow).toBe(5); // Friday
	});

	it('resolves nth weekdays (positive & negative), Easter computus, and month boundaries', () => {
		// Friday after US Thanksgiving 2027 (4th Thursday of Nov 2027 = Nov 25 -> Fri Nov 26)
		expect(evaluateDatePlan({
			base: { year: 2027, month: 11, weekday: 4, nth: 4 },
			steps: [{ op: 'weekday', weekday: 5, direction: '>' }],
		}, anchor, 'day')).toBe('2027-11-26T00:00:00');

		// Memorial Day 2027 (last Monday of May = May 31)
		expect(evaluateDatePlan({
			base: { year: 2027, month: 5, weekday: 1, nth: -1 },
		}, anchor, 'day')).toBe('2027-05-31T00:00:00');

		// Good Friday 2027 (Easter Sunday 2027 = Mar 28 -> Good Friday = Mar 26)
		expect(evaluateDatePlan({
			base: { year: 2027, holiday: 'easter' },
			steps: [{ op: 'add', days: -2 }],
		}, anchor, 'day')).toBe('2027-03-26T00:00:00');

		// End of February in leap year 2028
		expect(evaluateDatePlan({
			base: { year: 2028, month: 2, day: 1 },
			steps: [{ op: 'monthBoundary', edge: 'end' }],
			time: { hour: 17, minute: 30, second: 0 },
		}, anchor, 'minute')).toBe('2028-02-29T17:30:00');
	});

	it('preserves anchor clock time when adding clock units from anchor "now"', () => {
		expect(evaluateDatePlan({
			base: { anchor: 'now' },
			steps: [{ op: 'add', hours: 3, minutes: 15 }],
		}, anchor, 'minute')).toBe('2026-12-03T13:15:00');
	});

	it('returns null safely for invalid or malformed plans', () => {
		expect(evaluateDatePlan(null, anchor)).toBeNull();
		expect(evaluateDatePlan({ base: { year: 2027, month: 2, day: 31 } }, anchor)).toBeNull();
		expect(evaluateDatePlan({ base: { year: 2027, month: 11, weekday: 5, nth: 5 } }, anchor)).toBeNull();
		expect(evaluateDatePlan({ base: { anchor: 'now' }, steps: [{ op: 'eval' }] }, anchor)).toBeNull();
	});

	it('overrides a hallucinated LLM iso in parseAI when a valid plan is returned', async () => {
		initAI({
			providers: [{ id: 'mock', url: 'https://mock.local/v1/chat/completions', model: 'mock-1', key: 'k' }],
		});

		const mockPayload = {
			choices: [{
				message: {
					content: JSON.stringify({
						reasoning: 'Melbourne Cup is 1st Tuesday of Nov 2027; Friday before it.',
						plan: {
							base: { year: 2027, month: 11, weekday: 2, nth: 1 },
							steps: [{ op: 'weekday', weekday: 5, direction: '<' }],
						},
						iso: '2027-10-30T00:00:00', // Hallucinated Saturday!
						confidence: 0.97,
						ambiguous: false,
						granularity: 'day',
					}),
				},
			}],
		};

		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
			ok: true,
			status: 200,
			headers: new Headers({ 'content-type': 'application/json' }),
			json: async () => mockPayload,
			text: async () => JSON.stringify(mockPayload),
		} as any);

		try {
			const result = await parseAI('Friday before Melbourne Cup next year', {
				anchor,
				timeZone: 'Australia/Sydney',
				locale: 'en-AU',
				force: true,
			});

			expect(result.format('{wkd}, {yyyy}-{mmm}-{dd}')).toBe('Friday, 2027-Oct-29');
			expect(result.dow).toBe(5);
		} finally {
			fetchSpy.mockRestore();
		}
	});

	it('overrides hallucinated start/end ISOs in extractAI when startPlan/endPlan are returned', async () => {
		initAI({
			providers: [{ id: 'mock', url: 'https://mock.local/v1/chat/completions', model: 'mock-1', key: 'k' }],
		});

		const mockPayload = {
			choices: [{
				message: {
					content: JSON.stringify({
						events: [{
							label: 'Pre-Cup Dinner',
							startPlan: {
								base: { year: 2027, month: 11, weekday: 2, nth: 1 },
								steps: [{ op: 'weekday', weekday: 5, direction: '<' }],
								time: { hour: 18, minute: 0, second: 0 },
							},
							endPlan: {
								base: { year: 2027, month: 11, weekday: 2, nth: 1 },
								steps: [{ op: 'weekday', weekday: 5, direction: '<' }],
								time: { hour: 21, minute: 0, second: 0 },
							},
							start: '2027-10-30T18:00:00', // Hallucinated Saturday!
							end: '2027-10-30T21:00:00',
							type: 'interval',
							rawText: 'Friday before Melbourne Cup next year from 6pm to 9pm',
							confidence: 0.96,
						}],
						confidence: 0.96,
						reasoning: 'Extracted Pre-Cup Dinner.',
					}),
				},
			}],
		};

		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
			ok: true,
			status: 200,
			headers: new Headers({ 'content-type': 'application/json' }),
			json: async () => mockPayload,
			text: async () => JSON.stringify(mockPayload),
		} as any);

		try {
			const res = await extractAI('Pre-Cup Dinner on the Friday before Melbourne Cup next year from 6pm to 9pm', {
				anchor,
				timeZone: 'Australia/Sydney',
				locale: 'en-AU',
				force: true,
			});

			expect(res.events).toHaveLength(1);
			expect(res.events[0].start.format('{wkd}, {yyyy}-{mmm}-{dd} {hh}:{mi}')).toBe('Friday, 2027-Oct-29 18:00');
			expect(res.events[0].end?.format('{wkd}, {yyyy}-{mmm}-{dd} {hh}:{mi}')).toBe('Friday, 2027-Oct-29 21:00');
		} finally {
			fetchSpy.mockRestore();
		}
	});
});

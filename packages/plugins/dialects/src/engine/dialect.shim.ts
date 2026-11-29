import type { Tempo } from 'tempo-kit';
import { formatWithDialect, detectDialect } from './dialect.registry.js';
import { DIALECT } from '../constants.js';
import { isFunction, hasKey, isUndefined, isDefined } from 'tempo-kit/library';

/** @internal */
export function parseFromFormats(
	TempoClass: any,
	input: string,
	masks: string[],
	options: Tempo.Options = {},
): Tempo {
	if (options.dialect != null) {
		return (TempoClass as any).from(input, {
			...options,
			format: masks,
		});
	}

	let firstError: unknown;
	for (const mask of masks) {
		const dialect = detectDialect(mask);
		try {
			const t = (TempoClass as any).from(input, {
				...options,
				silent: true,
				format: mask,
				dialect,
			});
			if (t?.isValid)
				return options.silent
					? t
					: (TempoClass as any).from(input, {
						...options,
						format: mask,
						dialect,
					});
		} catch (err) {
			if (isUndefined(firstError))
				firstError = err;
		}
	}

	try {
		const fallback = (TempoClass as any).from(input, {
			...options,
			format: masks,
			dialect: DIALECT.Ldml,
		});
		if (!fallback?.isValid && isDefined(firstError))
			throw firstError;

		return fallback;
	} catch (fallbackErr) {
		throw isDefined(firstError) ? firstError : fallbackErr;
	}
}

/**
 * Attaches convenience shims for developers migrating from Luxon or Moment.
 */
export function attachDialectShims(TempoClass: any): void {
	// Instance method: t.toFormat()
	if (!TempoClass.prototype.toFormat) {
		Object.defineProperty(TempoClass.prototype, 'toFormat', {
			value: function toFormat(this: Tempo, mask: string, options: Tempo.FormatOptions = {}): string {
				if (hasKey(this, 'hasModule', isFunction) && !this.hasModule('FormatModule'))
					throw new Error("[Tempo Dialects] Formatting requires 'FormatModule'. Call 'Tempo.use(FormatModule)' first.");

				const zdt = this.toDateTime();
				return formatWithDialect(zdt, mask, {
					...this.config,
					...options,
					dialect: (options as any)?.dialect ?? DIALECT.Ldml,
				});
			},
			writable: false,
			configurable: true,
			enumerable: false,
		});
	}

	// Static method: Tempo.fromFormat()
	if (!TempoClass.fromFormat) {
		Object.defineProperty(TempoClass, 'fromFormat', {
			value: function fromFormat(input: string, mask: string, options: Tempo.Options = {}): Tempo {
				return (TempoClass as any).from(input, {
					...options,
					format: mask,
					dialect: options.dialect ?? DIALECT.Ldml,
				});
			},
			writable: false,
			configurable: true,
			enumerable: false,
		});
	}

	// Static method: Tempo.fromFormats()
	if (!TempoClass.fromFormats) {
		Object.defineProperty(TempoClass, 'fromFormats', {
			value: function fromFormats(input: string, masks: string[], options: Tempo.Options = {}): Tempo {
				return parseFromFormats(TempoClass, input, masks, options);
			},
			writable: false,
			configurable: true,
			enumerable: false,
		});
	}
}

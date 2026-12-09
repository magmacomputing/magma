/**
 * # Magma Library
 * This is a secondary entry point for the "Magma Utility Stack".
 * It provides curated access to the specific utilities Magma uses under the hood.
 */

export { BoundedCache } from '#library/cache.class.js';
export { Pledge } from '#library/pledge.class.js';
export * as cipher from '#library/cipher.library.js';
export * as webToken from '#library/webtoken.library.js';

export { enumify, Enum } from '#library/enumerate.library.js';
export { stringify } from '#library/runtime/serialize/serialize.stringify.js';
export { objectify, cloneify } from '#library/runtime/serialize/serialize.objectify.js';
export { parseJSONC, stripJSONC, cleanify, isJSON, rawJSON, isRawJSON } from '#library/json.library.js';
export { getContext, CONTEXT, deepFreeze } from '#library/utility.library.js';
export {
	getCountryFromTimeZone,
	getLC,
	watchIntl,
	type IntlSnapshot,
	type WatchIntlOptions,
	type IntlWatcher,
} from '#library/international.library.js';
export { Interval } from '#library/scheduling/interval.class.js';

export * from '#library/proxy.library.js';
export * from '#library/primitive.library.js';
export * from '#library/coercion.library.js';
export * from '#library/assertion.library.js';
export * from '#library/evaluation.library.js';
export * from '#library/function.library.js';
export * from '#library/object.library.js';
export * from '#library/array.library.js';
export * from '#library/string.library.js';
export * from '#library/number.library.js';
export * from '#library/temporal.library.js';
export * from '#library/calendar.library.js';
export * from '#library/rrule.library.js';
export * from '#library/cron.library.js';
export * from '#library/decorator.library.js';
export * from '#library/weakcache.class.js';
export * from '#library/finalizer.class.js';
export * from '#library/reactive.class.js';
export * from '#library/aborter.library.js';
export * from '#library/type.library.js';
export * from '#library/signify.library.js';


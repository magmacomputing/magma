import { byKey, byLkp, sortKey } from '#library/array.library.js';

describe('Array Library', () => {
	describe('byKey', () => {
		it('should group items by key', () => {
			const items = [{ cat: 'a', val: 1 }, { cat: 'b', val: 2 }, { cat: 'a', val: 3 }];
			const grouped = byKey(items, itm => itm.cat);
			expect(grouped.a).toEqual([{ cat: 'a', val: 1 }, { cat: 'a', val: 3 }]);
			expect(grouped.b).toEqual([{ cat: 'b', val: 2 }]);
		});

		it('should iterate over sparse array holes', () => {
			const sparseArr: (number | undefined)[] = [1];
			sparseArr[3] = 4; // indices 1 and 2 are sparse holes
			const grouped = byKey(sparseArr, itm => (itm === undefined ? 'missing' : 'present'));
			expect(grouped.present).toEqual([1, 4]);
			expect(grouped.missing).toEqual([undefined, undefined]);
		});

		it('should preserve distinct grouping keys for null, Set, Map, and RegExp fields', () => {
			const nullEmpty = byKey([{ k: null }, { k: '' }, { k: 'null' }], 'k');
			expect(Object.keys(nullEmpty)).toHaveLength(3);

			const sets = byKey([{ tag: new Set(['a']) }, { tag: new Set(['b']) }], 'tag');
			expect(Object.keys(sets)).toHaveLength(2);

			const maps = byKey([{ tag: new Map([['k', 1]]) }, { tag: new Map([['k', 2]]) }], 'tag');
			expect(Object.keys(maps)).toHaveLength(2);

			const regexps = byKey([{ tag: /a/i }, { tag: /b/g }], 'tag');
			expect(Object.keys(regexps)).toHaveLength(2);

			const symA = Symbol('x');
			const symB = Symbol('x');
			const syms = byKey([{ tag: symA }, { tag: symB }], 'tag');
			expect(Object.keys(syms)).toHaveLength(2);

			const lkp = byLkp([{ id: 42, name: 'Ada' }], 'id');
			expect(lkp[42]?.name).toBe('Ada');
		});
	});

	describe('sortKey', () => {
		it('should sort array of objects by property key', () => {
			const items = [{ name: 'Charlie' }, { name: 'Alice' }, { name: 'Bob' }];
			sortKey(items, 'name');
			expect(items).toEqual([{ name: 'Alice' }, { name: 'Bob' }, { name: 'Charlie' }]);
		});
	});
});

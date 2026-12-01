/** Extracts the key union of an object type (or `number` for arrays/tuples). */
export type KeyOf<T> = T extends readonly any[] ? number : keyof T;

/** Extracts the element type of a readonly array/tuple or the value union of an object type. */
export type ValueOf<T> = T extends readonly (infer U)[] ? U : T[keyof T];

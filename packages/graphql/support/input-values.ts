export const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null;

export const isString = (value: unknown): value is string =>
	typeof value === 'string';

/**
 * @returns the ids of an `ID` filter (`eq`, `in`), or the value itself when it is an id
 */
export const idValues = (value: unknown): string[] =>
	(isObject(value) ? [value.eq, value.in].flat() : [value]).filter(isString);

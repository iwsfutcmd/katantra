/** What a test expects, over node:assert: the few matchers the engine's tests use, by the names they had in Vitest. */
import assert from "node:assert/strict";

/** Values without the keys that are undefined: `{ a: 1, b: undefined }` says what `{ a: 1 }` does. */
const plain = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(plain);
  if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).flatMap(([k, v]) => (v === undefined ? [] : [[k, plain(v)]])));
};

/** `value` cut down to the keys `like` has, at every depth; a list is compared whole, item by item. */
const cutTo = (value: unknown, like: unknown): unknown => {
  if (Array.isArray(value) && Array.isArray(like)) return value.map((v, i) => (i < like.length ? cutTo(v, like[i]) : v));
  if (value === null || like === null || typeof value !== "object" || typeof like !== "object" || Array.isArray(value) || Array.isArray(like)) return value;
  return Object.fromEntries(Object.keys(like).flatMap((k) => (k in value ? [[k, cutTo((value as Record<string, unknown>)[k], (like as Record<string, unknown>)[k])]] : [])));
};

export const expect = (value: unknown, message?: string) => ({
  toBe: (expected: unknown): void => { assert.equal(value, expected, message); },
  toEqual: (expected: unknown): void => { assert.deepEqual(plain(value), plain(expected), message); },
  toMatchObject: (expected: object): void => { assert.deepEqual(plain(cutTo(value, expected)), plain(expected), message); },
  toBeUndefined: (): void => { assert.equal(value, undefined, message); },
  toBeGreaterThan: (least: number): void => { assert.ok(typeof value === "number" && value > least, message ?? `${String(value)} is not greater than ${String(least)}`); },
  toContain: (item: unknown): void => { assert.ok(Array.isArray(value) && value.includes(item), message ?? `${JSON.stringify(value)} does not contain ${JSON.stringify(item)}`); },
});

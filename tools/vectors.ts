/**
 * Runs vectors/ against the engine: `node tools/vectors.ts [part of an id]`. A vector passes where every field its
 * `expected` names has that value (what it leaves out is not asked), or where the request fails with its `error`.
 */
import { createHost, type Request } from "../engine/src/host.ts";
import { documents, grammarOf, languages, readVectors } from "./sources.ts";

/** An answer cut to the fields the expected one names. */
const cut = (actual: unknown, expected: unknown): unknown => {
  if (expected === null && actual === undefined) return null;
  if (Array.isArray(expected)) return Array.isArray(actual) && actual.length === expected.length ? expected.map((e, i) => cut(actual[i], e)) : actual;
  if (typeof expected === "object" && expected !== null && typeof actual === "object" && actual !== null) {
    return Object.fromEntries(Object.keys(expected).map((k) => [k, cut((actual as Record<string, unknown>)[k], (expected as Record<string, unknown>)[k])]));
  }
  return actual;
};

const host = createHost();
const docs = documents();
for (const id of languages()) host.open(grammarOf(id, docs));

const wanted = process.argv[2] ?? "";
let passed = 0;
const failed: string[] = [];
for (const { file, vectors } of readVectors()) {
  for (const v of vectors) {
    if (!v.id.includes(wanted)) continue;
    const answer = JSON.parse(host.call(JSON.stringify({ ...v.args, op: v.op } satisfies Request))) as { ok: true; result: unknown } | { ok: false; error: string };
    const good = v.error !== undefined ? !answer.ok && answer.error.includes(v.error) : answer.ok && JSON.stringify(cut(answer.result, v.expected)) === JSON.stringify(v.expected);
    if (good) passed++;
    else failed.push(`${file} ${v.id}\n  expected ${JSON.stringify(v.error ?? v.expected).slice(0, 400)}\n  given    ${JSON.stringify(answer.ok ? cut(answer.result, v.expected) : answer).slice(0, 400)}`);
  }
}
if (failed.length > 0) console.error(failed.slice(0, 20).join("\n"));
console.log(`${passed} vectors pass, ${failed.length} fail`);
process.exitCode = failed.length > 0 ? 1 : 0;

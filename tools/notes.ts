/**
 * Writes what is made from the rules: each language's tables of phrases and paradigms for a reviewer
 * (languages/<language>/notes/) and the vectors that pin them (vectors/).
 *
 *     npm run notes              # every language's
 *     npm run notes sk uz         # these languages'
 *     npm run notes -- --check    # writes nothing, and fails where a file would change
 *
 * Read every change before committing it: a vector that moves is a claim about the language that moved.
 */
import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { ROOT } from "./sources.ts";

const only = process.argv.slice(2).filter((x) => x !== "--check");
const env = process.argv.includes("--check") ? { ...process.env, NOTES_CHECK: "1" } : process.env;
const scripts = readdirSync(join(ROOT, "tools/notes")).filter((f) => f.endsWith(".ts")).sort();
const languageOf = (script: string): string => script.slice(0, script.indexOf("-"));
const unknown = only.filter((x) => !scripts.some((s) => languageOf(s) === x));
if (unknown.length > 0) throw new Error(`no script writes for ${unknown.join(", ")}`);
const queue = scripts.filter((s) => only.length === 0 || only.includes(languageOf(s)));

const run = promisify(execFile);
const worker = async (): Promise<void> => {
  for (let script = queue.shift(); script !== undefined; script = queue.shift()) {
    await run(process.execPath, [join(ROOT, "tools/notes", script)], { cwd: ROOT, env, maxBuffer: 1 << 28 });
    console.log(script);
  }
};
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, worker));

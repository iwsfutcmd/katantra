/**
 * Builds dist/, everything that ships (spec/README.md): grammars as JSON, tables, the engine in one file, the Python
 * reader, the schemas and the spec, and a manifest with every file's checksum. Languages are built side by side.
 *
 *     node tools/build.ts [--only jv,uz]
 *     node tools/build.ts --source          # dist-source/: only what ships as it is written, in a second
 */
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { build } from "esbuild";
import { FORMAT, type GrammarFile } from "../engine/src/grammar.ts";
import { documents, grammarOf, languages, ROOT, version } from "./sources.ts";
import { joined, leftOut, sliceOf, type Sliced } from "./tables.ts";

const SOURCE = process.argv.includes("--source");
const DIST = join(ROOT, SOURCE ? "dist-source" : "dist");
const write = (path: string, text: string): void => {
  mkdirSync(dirname(join(DIST, path)), { recursive: true });
  writeFileSync(join(DIST, path), text);
};
const flag = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i < 0 ? undefined : process.argv[i + 1];
};

/** The commit built, with `+` where files are changed since. */
const commit = (): string => {
  const git = (...args: string[]): string => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8" }).trim();
  return git("rev-parse", "HEAD") + (git("status", "--porcelain") === "" ? "" : "+");
};

/** A slice of a language's tables is made in a process of its own, which prints it: `--slice jv 0 8`. */
const at = process.argv.indexOf("--slice");
if (at > 0) {
  const [id = "", part, of] = process.argv.slice(at + 1);
  process.stdout.write(JSON.stringify(sliceOf(JSON.parse(readFileSync(join(DIST, "grammar", `${id}.json`), "utf8")) as GrammarFile, { part: Number(part), of: Number(of) }) ?? null));
} else {
  await main();
}

async function main(): Promise<void> {
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const lines: Record<string, unknown> = SOURCE ? Object.fromEntries(languages().map((id) => [id, {}])) : await made();

for (const f of readdirSync(join(ROOT, "schemas"))) cpSync(join(ROOT, "schemas", f), join(DIST, "schemas", f));
cpSync(join(ROOT, "spec"), join(DIST, "spec"), { recursive: true });
// The languages as they are written (README.md, "How it is laid out").
for (const d of ["languages", "schemes", "keyboards", "characters", "numbers", "transforms", "words", "vectors"]) cpSync(join(ROOT, d), join(DIST, d), { recursive: true });
// The engine as it is written, for a TypeScript project that builds its own (it takes only what it uses of it).
cpSync(join(ROOT, "engine/src"), join(DIST, "engine/src"), { recursive: true });
cpSync(join(ROOT, "tools/vendor.py"), join(DIST, "vendor.py"));
cpSync(join(ROOT, "python/katantra.py"), join(DIST, "python/katantra.py"));
for (const f of ["LICENSE-MIT", "LICENSE-APACHE", "LICENSE-CC-BY-SA", "LICENSE-CC-BY", "LICENSE-UNICODE"]) cpSync(join(ROOT, f), join(DIST, f));

const walk = (dir: string): readonly string[] =>
  readdirSync(join(DIST, dir)).sort().flatMap((f) => {
    const path = dir === "" ? f : `${dir}/${f}`;
    return statSync(join(DIST, path)).isDirectory() ? walk(path) : [path];
  });
const files = Object.fromEntries(walk("").map((path) => [path, { sha256: createHash("sha256").update(readFileSync(join(DIST, path))).digest("hex"), bytes: statSync(join(DIST, path)).size }]));
write("manifest.json", `${JSON.stringify({ format: FORMAT, version: version(), commit: commit(), languages: Object.fromEntries(Object.entries(lines).sort(([a], [b]) => (a < b ? -1 : 1))), files }, null, 1)}\n`);
console.log(`${SOURCE ? "dist-source" : "dist"}/: ${Object.keys(files).length} files, ${Object.keys(lines).length} languages`);
}

/** What is made from the sources: the engine in one file, the grammars as JSON and the tables. What the manifest says of each language. */
async function made(): Promise<Record<string, unknown>> {
mkdirSync(join(DIST, "engine"), { recursive: true });
const notice = `/* katantra ${version()}, MIT OR Apache-2.0. Contains unicode-segmenter (MIT, (c) Hyeseong Kim), with Unicode data (Unicode-3.0). */`;
const shared = { bundle: true, minify: true, target: "es2022", charset: "ascii", legalComments: "none", banner: { js: notice }, logLevel: "warning" } as const;
await Promise.all([
  build({ ...shared, entryPoints: [join(ROOT, "engine/src/index.ts")], format: "esm", outfile: join(DIST, "engine/katantra.mjs") }),
  // For a host with no modules: one name, `katantra`, whose `createHost` answers in JSON.
  build({ ...shared, entryPoints: [join(ROOT, "engine/src/host.ts")], format: "iife", globalName: "katantra", outfile: join(DIST, "engine/katantra.iife.js") }),
]);
execFileSync(join(ROOT, "node_modules/.bin/tsc"), ["-p", join(ROOT, "tsconfig.types.json")], { stdio: "inherit" });
write("engine/katantra.d.mts", 'export * from "./types/index.js";\n');

const wanted = flag("--only")?.split(",") ?? languages();
const docs = documents();
const grammars = new Map(wanted.map((id) => [id, { ...grammarOf(id, docs), version: version() }]));
for (const [id, file] of grammars) write(`grammar/${id}.json`, `${JSON.stringify(file)}\n`);
// A language of many words is made in slices, so that one of them does not keep the rest waiting.
const SLICE = 80;
const jobs = [...grammars].flatMap(([id, file]) => {
  const of = Math.ceil((file.lexicon?.lexemes.length ?? 0) / SLICE);
  return Array.from({ length: of }, (_, part) => ({ id, part, of }));
});
const slices = new Map<string, Sliced[]>(wanted.map((id) => [id, []]));
await Promise.all(
  Array.from({ length: availableParallelism() }, async () => {
    for (let job = jobs.shift(); job !== undefined; job = jobs.shift()) {
      const { id, part, of } = job;
      const text = await new Promise<string>((done, fail) => {
        execFile(process.execPath, [import.meta.filename, "--slice", id, String(part), String(of)], { maxBuffer: 1 << 28 }, (e, stdout, stderr) => (e ? fail(new Error(`${id}: ${stderr || e.message}`)) : done(stdout)));
      });
      const slice = JSON.parse(text) as Sliced | null;
      if (slice !== null) slices.get(id)?.push(slice);
    }
  }),
);
const lines: Record<string, unknown> = {};
for (const [id, file] of grammars) {
  const made = slices.get(id) ?? [];
  const tables = made.length === 0 ? undefined : joined(id, made);
  if (tables !== undefined) {
    write(`tables/${id}/forms.tsv`, tables.forms);
    write(`tables/${id}/lexemes.tsv`, tables.lexemes);
  }
  const out = leftOut(id);
  lines[id] = {
    // No grammar here has been signed off by a speaker or a specialist yet.
    status: "draft",
    orthographies: Object.keys(file.orthographies),
    schemes: Object.keys(file.schemes),
    ...(file.lexicon !== undefined && { lexemes: file.lexicon.lexemes.length }),
    ...(tables !== undefined && {
      tables: {
        rows: tables.rows,
        columns: tables.orthographies,
        ...(tables.without.length > 0 && { without: tables.without }),
        ...(tables.truncated.length > 0 && { truncated: tables.truncated }),
        ...(out.length > 0 && { leftOut: out }),
      },
    }),
  };
}
return lines;
}

/** Checks the sources: each document against its schema, ids and file names, NFC, no literal invisible characters, and that each grammar opens. */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { isScalar, parse, parseDocument, visit } from "yaml";
import type { LanguageDeclaration, Lexicon, Orthography, ReadingScheme, WordLists } from "../engine/src/generated/schema.ts";
import { createHost } from "../engine/src/host.ts";
import { compileSchemeRewrite, type RewriteTo } from "../engine/src/lexicon/rewrite.ts";
import { besideIds, compileWriting } from "../engine/src/lexicon/write.ts";
import { documents, grammarOf, languages, readSchema, ROOT, SCHEMAS } from "./sources.ts";

const problems: string[] = [];
const ajv = new Ajv2020({ strict: true, allErrors: true });
ajv.addKeyword({ keyword: "tsType", schemaType: "string" });
for (const name of SCHEMAS) ajv.addSchema(readSchema(name));

/** Windows keeps these names for devices (and they are languages: con is Cofán, prn Prasun), so a file named so has `_` after it. */
const DEVICE = /^(?:con|prn|aux|nul|com\d|lpt\d)(?=\.|$)/iu;

const docs = documents();
for (const { path, schema, data } of docs) {
  const validate = ajv.getSchema(`https://katantra.invalid/schemas/v1/${schema}.schema.json`);
  if (validate === undefined) throw new Error(`no schema ${schema}`);
  if (!validate(data)) problems.push(...(validate.errors ?? []).slice(0, 5).map((e) => `${path}${e.instancePath}: ${e.message ?? ""}`));
  const id = String((data as { id?: unknown }).id);
  if (schema === "orthography" && basename(path) !== `${id.replace("/", ".")}.yaml`) problems.push(`${path}: its id is ${id}`);
  if (["reading-scheme", "keyboard-layout", "character-table", "numbers"].includes(schema) && basename(path).replace(/\.\w+$/u, "") !== id.replace(DEVICE, "$&_")) problems.push(`${path}: its id is ${id}`);
}

// Lexemes stand in the order of their ids, each once, so that an entry has one place and two edits rarely meet.
for (const { path, schema, data } of docs) {
  if (schema === "vocalization" && basename(path) !== `${(data as { orthography: string }).orthography.replace("/", ".")}.yaml`) problems.push(`${path}: its orthography is ${(data as { orthography: string }).orthography}`);
  if (schema !== "lexicon") continue;
  const ids = (data as { lexemes: { id: string }[] }).lexemes.map((l) => l.id);
  ids.forEach((id, i) => {
    if (i > 0 && !((ids[i - 1] as string) < id)) problems.push(`${path}: ${id} stands after ${String(ids[i - 1])}`);
  });
}

// A word that governs either of two values names a choice of its language, a value for each of the choice's meanings, each one it governs.
for (const { path, schema, data } of docs) {
  if (schema !== "lexicon") continue;
  const language = docs.find((d) => d.schema === "language" && dirname(d.path) === dirname(path))?.data as LanguageDeclaration | undefined;
  for (const [id, choice] of Object.entries(language?.choices ?? {})) for (const c of choice.not ?? []) if (language?.semanticClasses?.[c] === undefined) problems.push(`${path}: the choice ${id} names no semantic class ${c}`);
  for (const l of (data as Lexicon).lexemes) for (const [id, values] of Object.entries(l.governs ?? {})) {
    const between = language?.choices?.[id]?.between ?? [];
    if ([...between].sort().join() !== Object.keys(values).sort().join()) problems.push(`${path}: ${l.id} governs by ${id}, whose meanings are ${between.join(", ") || "not stated"}`);
    for (const [feature, value] of Object.values(values).flatMap((v) => Object.entries(v))) if (l.feats?.[feature]?.split(",").includes(value) !== true) problems.push(`${path}: ${l.id} governs no ${feature}=${value}`);
  }
}

// Number words: every string in NFC, the tag the language's own; the asterisk on a reconstructed language's words, and on no other's.
for (const { path, schema, data } of docs) {
  if (schema !== "numbers") continue;
  const { id, tag, words } = data as { id: string; tag: string; words: Record<string, { text: string; also?: { text?: string }[] }> };
  const proto = tag.includes("-x-proto");
  if (!tag.startsWith(`${id.split("-")[0] as string}-`) || id.includes("-") !== proto) problems.push(`${path}: its tag is ${tag}`);
  for (const [n, w] of Object.entries(words))
    for (const { text } of [w, ...(w.also ?? [])]) if (text?.startsWith("*") !== proto && text !== undefined) problems.push(`${path}: ${n} is ${text}`);
  const whole = JSON.stringify(data);
  if (whole !== whole.normalize("NFC")) problems.push(`${path}: not in NFC`);
}

// Every value is what readers of YAML 1.1 (PyYAML) take it for too: to them an unquoted on, off, yes or no is a boolean.
for (const { path } of docs) {
  if (!path.endsWith(".yaml")) continue;
  const text = readFileSync(join(ROOT, path), "utf8");
  if (!/\b(?:on|off|yes|no)\b/iu.test(text)) continue;
  visit(parseDocument(text), (_, node) => {
    if (isScalar(node) && node.type === "PLAIN" && /^(?:on|off|yes|no)$/iu.test(node.source ?? "")) problems.push(`${path}: ${String(node.source)} needs quotes`);
  });
}

// An orthography's `writing` compiles, and takes only variations its spelling has.
for (const { path, schema, data } of docs) {
  if (schema !== "orthography") continue;
  const orthography = data as unknown as Orthography;
  const made = compileWriting(orthography);
  if (!made.ok) problems.push(...made.error.map((e) => `${path}: ${e}`));
  const ids = new Set([undefined, ...(orthography.layers ?? []).map((l) => l.id)].flatMap((l) => [...besideIds(orthography, l)]));
  for (const { take } of orthography.writing?.beside ?? []) if (!ids.has(take)) problems.push(`${path}: writing.beside takes ${take}, no spelling alternative marked beside`);
}

// A scheme's rewrites compile, whether or not a vector asks for them.
for (const { path, schema, data } of docs) {
  if (schema !== "reading-scheme") continue;
  const scheme = data as ReadingScheme;
  for (const to of Object.keys(scheme.rewrites ?? {}) as RewriteTo[]) {
    const made = compileSchemeRewrite(scheme, to);
    if (!made.ok) problems.push(...made.error.map((e) => `${path}: ${e}`));
  }
}

const walk = (dir: string): readonly string[] => readdirSync(join(ROOT, dir)).filter((f) => f !== "__pycache__").flatMap((f) => (statSync(join(ROOT, dir, f)).isDirectory() ? walk(`${dir}/${f}`) : [`${dir}/${f}`]));

// Word lists: each file described, and as it is described: NFC, a word a line, its columns.
const present = new Set(docs.filter((d) => d.schema === "word-lists").flatMap(({ path }) => walk(dirname(path)).filter((f) => !f.endsWith("/lists.json"))));
for (const { path, schema, data } of docs) {
  if (schema !== "word-lists") continue;
  const { id, lists } = data as unknown as WordLists;
  if (dirname(path) !== `words/${id}`) problems.push(`${path}: its id is ${id}`);
  for (const l of lists) {
    const file = `${dirname(path)}/${l.file}`;
    if (!present.delete(file)) {
      problems.push(`${path}: there is no ${l.file}`);
      continue;
    }
    const whole = readFileSync(join(ROOT, file), "utf8");
    if (whole !== whole.normalize("NFC")) problems.push(`${file}: not in NFC`);
    if (!whole.endsWith("\n")) problems.push(`${file}: its last line is not ended`);
    const lines = whole.split("\n").slice(0, -1);
    const columns = l.header === true ? (lines[0] ?? "").split("\t").length : Object.keys(l.columns).length;
    lines.forEach((line, i) => {
      if (l.comments !== undefined && line.startsWith(l.comments)) return;
      const cells = line.split("\t");
      if (l.comments !== undefined && cells.at(-1)?.startsWith(l.comments) === true) cells.pop();
      if (cells.length !== columns || cells[0] === "") problems.push(`${file}:${i + 1}: ${cells.length} columns, not ${columns}`);
    });
  }
}
problems.push(...[...present].map((f) => `${f}: not in its lists.json`));

// tests/schemas/<schema>/{valid,invalid}/*.yaml: what each schema must take and must refuse.
let examples = 0;
for (const schema of readdirSync(join(ROOT, "tests/schemas"))) {
  const validate = ajv.getSchema(`https://katantra.invalid/schemas/v1/${schema}.schema.json`);
  if (validate === undefined) throw new Error(`tests/schemas/${schema}: no such schema`);
  for (const kind of ["valid", "invalid"] as const) {
    for (const file of readdirSync(join(ROOT, "tests/schemas", schema, kind))) {
      const path = `tests/schemas/${schema}/${kind}/${file}`;
      examples += 1;
      if (validate(parse(readFileSync(join(ROOT, path), "utf8"))) !== (kind === "valid")) problems.push(`${path}: ${kind === "valid" ? ajv.errorsText(validate.errors) : "the schema takes it"}`);
    }
  }
}

// Every path can be checked out on Windows and macOS: no device's name, no character refused there, no two that differ only in case.
const tracked = execFileSync("git", ["-C", ROOT, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" }).split("\0").filter((f) => f !== "");
const folded = new Map<string, string>();
for (const path of tracked) {
  if (path.split("/").some((part) => DEVICE.test(part) || /[<>:"\\|?*]|[. ]$/u.test(part))) problems.push(`${path}: Windows cannot have a file of this name`);
  const twin = folded.get(path.toLowerCase());
  if (twin !== undefined && twin !== path) problems.push(`${path}: differs from ${twin} only in case`);
  folded.set(path.toLowerCase(), path);
}

const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/u;
for (const path of ["languages", "schemes", "keyboards", "characters", "numbers", "words", "schemas", "vectors", "texts", "spec", "engine/src", "tools"].flatMap(walk)) {
  readFileSync(join(ROOT, path), "utf8").split("\n").forEach((line, i) => {
    // Joiners inside a word of running prose (a Persian example in a comment or a note) are its spelling, not data.
    const prose = /^\s*(?:- )?notes?:/u.test(line) ? 0 : line.lastIndexOf("# ");
    const seen = prose < 0 ? line : line.slice(0, prose) + line.slice(prose).replace(/(?<=[\p{L}\p{M}])[\u200C\u200D](?=[\p{L}\p{M}])/gu, "");
    const found = INVISIBLE.exec(seen);
    if (found !== null) problems.push(`${path}:${i + 1}: a literal U+${found[0].charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}: write it as an escape`);
  });
}

const host = createHost();
for (const id of languages()) {
  try {
    host.open(grammarOf(id, docs));
  } catch (e) {
    problems.push(`${id}: ${(e as Error).message}`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${docs.length} documents and ${languages().length} grammars are sound, ${examples} schema examples as they should be`);

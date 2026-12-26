/** Checks the sources: each document against its schema, ids and file names, NFC, no literal invisible characters, and that each grammar opens. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { parse } from "yaml";
import { createHost } from "../engine/src/host.ts";
import { documents, grammarOf, languages, readSchema, ROOT, SCHEMAS } from "./sources.ts";

const problems: string[] = [];
const ajv = new Ajv2020({ strict: true, allErrors: true });
ajv.addKeyword({ keyword: "tsType", schemaType: "string" });
for (const name of SCHEMAS) ajv.addSchema(readSchema(name));

const docs = documents();
for (const { path, schema, data } of docs) {
  const validate = ajv.getSchema(`https://katantra.invalid/schemas/v1/${schema}.schema.json`);
  if (validate === undefined) throw new Error(`no schema ${schema}`);
  if (!validate(data)) problems.push(...(validate.errors ?? []).slice(0, 5).map((e) => `${path}${e.instancePath}: ${e.message ?? ""}`));
  const id = String((data as { id?: unknown }).id);
  if (schema === "orthography" && basename(path) !== `${id.replace("/", ".")}.yaml`) problems.push(`${path}: its id is ${id}`);
  if (["reading-scheme", "keyboard-layout", "character-table", "numbers"].includes(schema) && basename(path).replace(/\.\w+$/u, "") !== id) problems.push(`${path}: its id is ${id}`);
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

// Number words: every string in NFC, the tag the language's own.
for (const { path, schema, data } of docs) {
  if (schema !== "numbers") continue;
  const { id, tag } = data as { id: string; tag: string };
  if (!tag.startsWith(`${id}-`)) problems.push(`${path}: its tag is ${tag}`);
  const whole = JSON.stringify(data);
  if (whole !== whole.normalize("NFC")) problems.push(`${path}: not in NFC`);
}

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

const INVISIBLE = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/u;
const walk = (dir: string): readonly string[] => readdirSync(join(ROOT, dir)).filter((f) => f !== "__pycache__").flatMap((f) => (statSync(join(ROOT, dir, f)).isDirectory() ? walk(`${dir}/${f}`) : [`${dir}/${f}`]));
for (const path of ["languages", "schemes", "keyboards", "characters", "numbers", "schemas", "vectors", "spec", "engine/src", "tools"].flatMap(walk)) {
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

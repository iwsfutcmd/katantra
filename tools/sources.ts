/** Reads the sources: the schemas, each language's grammar, the reading schemes. Built files are made from what this gives. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parse } from "yaml";
import { FORMAT, type GrammarFile } from "../engine/src/grammar.ts";
import type { GlossLabels, LanguageDeclaration, Lexicon, Orthography, ReadingScheme } from "../engine/src/generated/schema.ts";

export const ROOT = resolve(import.meta.dirname, "..");
export const SCHEMAS = ["character-table", "common", "gloss-labels", "keyboard-layout", "language", "lexicon", "numbers", "orthography", "reading-scheme", "vocalization", "word-lists"] as const;

const text = (path: string): string => readFileSync(join(ROOT, path), "utf8");
const list = (path: string): readonly string[] => (existsSync(join(ROOT, path)) ? readdirSync(join(ROOT, path)).filter((f) => !f.startsWith(".")).sort() : []);

export const version = (): string => (JSON.parse(text("package.json")) as { version: string }).version;
export const readSchema = (name: string): object => JSON.parse(text(`schemas/${name}.schema.json`)) as object;
export const languages = (): readonly string[] => list("languages").filter((f) => !f.includes("."));
export const readVectors = (): readonly { readonly file: string; readonly vectors: readonly Vector[] }[] =>
  list("vectors").filter((f) => f.endsWith(".json")).map((file) => ({ file, vectors: (JSON.parse(text(`vectors/${file}`)) as { vectors: Vector[] }).vectors }));

export interface Vector {
  readonly id: string;
  readonly op: string;
  readonly args: Readonly<Record<string, unknown>>;
  readonly expected?: unknown;
  readonly error?: string;
}

export const INVISIBLE = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

/** With NOTES_CHECK set, nothing is written: a file that would change is an error (`npm run notes -- --check`). */
const write = (path: string, data: string): void => {
  if (process.env["NOTES_CHECK"] !== undefined) {
    if (!existsSync(join(ROOT, path)) || text(path) !== data) throw new Error(`${path} is not what the rules give now: npm run notes, and read the change`);
    return;
  }
  mkdirSync(dirname(join(ROOT, path)), { recursive: true });
  writeFileSync(join(ROOT, path), data);
};

/** Writes vectors/<name>.json, invisible characters as escapes. */
export const writeVectors = (name: string, doc: { readonly $comment: string; readonly vectors: readonly unknown[] }): void =>
  write(`vectors/${name}.json`, `${JSON.stringify(doc, null, 1).replace(INVISIBLE, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`)}\n`);

/** Writes a table that is made from the rules: languages/<language>/notes/<name>.md, invisible characters as Markdown reads them (`&#x200C;`). */
export const writeNote = (language: string, name: string, markdown: string): void => write(`languages/${language}/notes/${name}.md`, markdown.replace(INVISIBLE, (c) => `&#x${c.charCodeAt(0).toString(16).toUpperCase()};`));

/** An orthography by its id, `uz-Latn/standard`, whichever language it is of. */
export const readOrthography = (id: string): Orthography => {
  const file = `${id.replace("/", ".")}.yaml`;
  const language = languages().find((l) => existsSync(join(ROOT, `languages/${l}/orthographies/${file}`)));
  if (language === undefined) throw new Error(`no orthography ${id}`);
  return parse(text(`languages/${language}/orthographies/${file}`)) as Orthography;
};

/** Every source document with its schema's name, for the checks; `of`: of these languages alone. */
export const documents = (of: readonly string[] = languages()): readonly { readonly path: string; readonly schema: string; readonly data: unknown }[] => [
  { path: "languages/gloss-labels.yaml", schema: "gloss-labels", data: parse(text("languages/gloss-labels.yaml")) },
  ...list("characters").filter((f) => f.endsWith(".json")).map((f) => ({ path: `characters/${f}`, schema: "character-table", data: JSON.parse(text(`characters/${f}`)) as unknown })),
  ...list("numbers").filter((f) => f.endsWith(".json")).map((f) => ({ path: `numbers/${f}`, schema: "numbers", data: JSON.parse(text(`numbers/${f}`)) as unknown })),
  ...list("words").filter((f) => !f.includes(".")).map((id) => ({ path: `words/${id}/lists.json`, schema: "word-lists", data: JSON.parse(text(`words/${id}/lists.json`)) as unknown })),
  ...list("keyboards").map((f) => ({ path: `keyboards/${f}`, schema: "keyboard-layout", data: parse(text(`keyboards/${f}`)) as unknown })),
  ...list("schemes").map((f) => ({ path: `schemes/${f}`, schema: "reading-scheme", data: parse(text(`schemes/${f}`)) as unknown })),
  ...of.flatMap((id) => [
    ...(["language", "lexicon"] as const).flatMap((schema) => {
      const path = `languages/${id}/${schema === "lexicon" ? "lexemes" : "language"}.yaml`;
      return existsSync(join(ROOT, path)) ? [{ path, schema, data: parse(text(path)) as unknown }] : [];
    }),
    ...list(`languages/${id}/orthographies`).map((f) => ({ path: `languages/${id}/orthographies/${f}`, schema: "orthography", data: parse(text(`languages/${id}/orthographies/${f}`)) as unknown })),
    ...list(`languages/${id}/vocalizations`).map((f) => ({ path: `languages/${id}/vocalizations/${f}`, schema: "vocalization", data: parse(text(`languages/${id}/vocalizations/${f}`)) as unknown })),
  ]),
];

const at = <T>(docs: ReturnType<typeof documents>, path: string): T | undefined => docs.find((d) => d.path === path)?.data as T | undefined;

/** A language as it ships: one object with everything the engine reads, and only the schemes its orthographies use. */
export const grammarOf = (id: string, docs: ReturnType<typeof documents> = documents([id])): GrammarFile => {
  const language = at<LanguageDeclaration>(docs, `languages/${id}/language.yaml`);
  const lexicon = at<Lexicon>(docs, `languages/${id}/lexemes.yaml`);
  const orthographies = docs.filter((d) => d.path.startsWith(`languages/${id}/orthographies/`)).map((d) => d.data as Orthography);
  const used = new Set(orthographies.flatMap((o) => [...(o.layers ?? []).flatMap((l) => (l.scheme === undefined ? [] : [l.scheme])), ...(o.sound?.from === "reading" ? [o.sound.scheme] : [])]) as string[]);
  const schemes = docs.filter((d) => d.schema === "reading-scheme").map((d) => d.data as ReadingScheme).filter((s) => used.has(s.id) || s.language === id);
  return {
    format: FORMAT,
    id,
    ...(language !== undefined && { language }),
    ...(lexicon !== undefined && { lexicon }),
    orthographies: Object.fromEntries(orthographies.map((o) => [o.id, o])),
    schemes: Object.fromEntries(schemes.map((s) => [s.id, s])),
    glossLabels: at<GlossLabels>(docs, "languages/gloss-labels.yaml") as GlossLabels,
  };
};

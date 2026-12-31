/**
 * Persian subjects and what they mark (merging across words: languages/fa's `phrase`, one merge, ADR 0158 carried to
 * phrases): a subject marks its person and number on its head (a finite verb's person ending, the copula), found by
 * `mergeFor` in place of the one the head was given. Writes the tables a reviewer reads, languages/fa/notes/phrases.md, and
 * the vectors that pin them, vectors/realise-fa-phrases.json. Run after changing the rules (and
 * after a reviewer has checked the change):
 *   node tools/notes/fa-phrases.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LanguageDeclaration, Lexicon } from "../../engine/src/index.ts";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, findHeads, phraseVariants, realisePhrase, spell, swapsAt, type PhraseRealisedWord, type PhraseWord } from "../../engine/src/index.ts";
import { readOrthography, writeNote, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(readFileSync(`${ROOT}/languages/fa/language.yaml`, "utf8")) as LanguageDeclaration;
const lexicon = parse(readFileSync(`${ROOT}/languages/fa/lexemes.yaml`, "utf8")) as Lexicon;
const arabicProfile = readOrthography("fa-Arab/standard");
const lang = compileLanguage(declared, lexicon);
const notation = declared.notation ?? { sets: {} };
const arab = compileSpeller(arabicProfile, notation);
if (!lang.ok || !arab.ok) throw new Error(JSON.stringify([lang, arab].flatMap((r) => (r.ok ? [] : r.error))));

/**
 * A phrase in shorthand, as the phrase explorer's address writes it: words apart by spaces, each its lexemes apart by
 * commas (the base marked by a leading * where there are several), then `>head:rel` where it depends on another.
 */
const parsePhrase = (spec: string): PhraseWord[] =>
  spec.split(" ").map((word, k) => {
    const [body = "", dep] = word.split(">");
    const lexemes = body.split(",").map((id) => (id.startsWith("*") ? { lexeme: `lexeme:${id.slice(1)}`, base: true } : { lexeme: `lexeme:${id}` }));
    const at = dep?.indexOf(":") ?? -1;
    return {
      n: k + 1,
      lexemes: lexemes.length === 1 ? [{ lexeme: (lexemes[0] as { lexeme: string }).lexeme }] : lexemes,
      ...(dep !== undefined && { head: Number(dep.slice(0, at)), rel: dep.slice(at + 1) }),
    };
  });

const vectors: unknown[] = [];
const short = (id: string): string => id.replace(/^lexeme:/u, "");
const spelled = (words: readonly PhraseRealisedWord[]): string =>
  `<bdi lang="fa-Arab" dir="rtl">${words.map((w) => spell(arab.value, w.realisation.form).spelling).join(" ")}</bdi>`;

/** A phrase realised and spelled, pinned as a vector under `id`; an error as ✗ and its kind. */
const phrase = (id: string, spec: string): { text: string; words?: readonly PhraseRealisedWord[] } => {
  const words = parsePhrase(spec);
  const r = realisePhrase(lang.value, words);
  const args = { lang: "fa", words };
  if (!r.ok) {
    vectors.push({ id: `realise/fa/phrase/${id}`, op: "realise-phrase", args, expected: { ok: false, error: r.error }, note: `${spec}: ${r.error.kind}.` });
    const e = r.error.kind === "word" ? r.error.error : r.error;
    const what = [e.kind, "feature" in e ? e.feature : undefined, "lexemes" in e ? `(${e.lexemes.map(short).join(", ")})` : undefined, "lexeme" in e ? short(e.lexeme) : undefined, "at" in e ? `(at ${String(e.at)})` : undefined, "missing" in e ? e.missing.join(" ") : undefined];
    return { text: `✗ ${what.filter((x) => x !== undefined).join(" ")}` };
  }
  const text = spelled(r.value);
  vectors.push({
    id: `realise/fa/phrase/${id}`,
    op: "realise-phrase",
    args,
    expected: { ok: true, value: r.value.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) },
    note: `${spec}.`,
  });
  return { text, words: r.value };
};

/** What the head marks: its lexemes after the merge, those it was given and lost named. */
const how = (w: PhraseRealisedWord | undefined): string => {
  if (w === undefined) return "";
  const lexemes = w.lexemes.map((l) => (l.base === true ? `**${short(l.lexeme)}**` : short(l.lexeme))).join(" + ");
  return `${lexemes}${w.removed.length > 0 ? ` (in place of ${w.removed.map(short).join(", ")})` : ""}`;
};

const SUBJECTS = [
  ["man", "I"],
  ["to", "you (one, familiar)"],
  ["u", "he, she"],
  ["ma", "we"],
  ["shoma", "you (several people)"],
  ["shoma.formal", "you (one person, politely)"],
  ["ishan", "they (politely)"],
  ["ishan.formal", "he, she (politely)"],
  ["*bachche", "the child"],
  ["*bachche,pl", "the children"],
  ["*ketab,pl", "the books"],
] as const;
const HEADS = [
  ["past", "raftam, I went: the past's person endings", "*raftan,past,1sg"],
  ["present", "miravam, I go: the present's person endings", "mi,*raftan,pres,1sg"],
  ["copula", "hastam, I am: the copula", "*budan,pres,1sg"],
] as const;
const name = (s: string): string => s.replace(/^\*/u, "").replace(",pl", "-hā");

let out = `# fa subjects: agreement across words (generated)
Written by tools/notes/fa-phrases.ts from languages/fa: never by hand.
Merging across words: each phrase is its words joined by their relations (a token's \`head\` and \`rel\`). One merge: a word
merges onto its head's phrase as a lexeme merges onto its word, by its part of speech's \`on\` in language.yaml's
\`phrase\`. A subject (\`nsubj\`) stands before its head and has its person and number marked there (\`marks\`): its head takes
them, by \`mergeFor\`, in place of the person ending it was given (Yousef 2018, section 11.4, p. 178). A noun or a name heads a
third person's phrase (\`realises: {Person: '3'}\`). Every form is REVIEW.

The ezafe (ADR 0166) links a noun to what follows it within one word: a clitic the noun's token lists, never a merge
across words. Persian possessors stand after the noun with the ezafe (کتابِ من) or as a clitic on it (کتابم); neither
marks anything on another word, so neither is a phrase relation here. Which of the two a sentence takes is its accept set's.

To try one, open Nabu's phrase explorer in debug mode (the course's Data pages link it), or write the phrase in this page's
shorthand into its address: \`#/fa/fa-Arab/standard/phrases/w=man>2:nsubj *raftan,past,1sg\` (words apart by spaces, each
its lexemes apart by commas, the base marked *, then \`>head:rel\`).
`;
for (const [key, title, head] of HEADS) {
  out += `\n## ${title}\n\n| subject | | the phrase | the head |\n|---|---|---|---|\n`;
  for (const [s, gloss] of SUBJECTS) {
    const r = phrase(`${key}/${name(s)}`, `${s}>2:nsubj ${head}`);
    out += `| ${name(s)} | ${gloss} | ${r.text} | ${how(r.words?.[1])} |\n`;
  }
}
out += `
## A noun said of its subject

Two lexemes شما, said and written alike (#10): \`shoma\` to several people, \`shoma.formal\` to one politely; and two ایشان (#61):
\`ishan\` of several, \`ishan.formal\` of one politely. All take the plural verb. A noun said of a
polite one is singular (Yousef 2018, p. 185); of any other subject the rules leave its number open. A name is said of one
person only.
It is stated on its token (\`xcomp\` of the copula, whose subject it reads: \`controller\`).

| | the phrase |
|---|---|
`;
const PREDICATES = [
  ["polite", "shoma.formal>3:nsubj *daneshju>3:xcomp *budan,pres,2pl", "to one person politely: a singular noun"],
  ["refused/polite-plural", "shoma.formal>3:nsubj *daneshju,pl>3:xcomp *budan,pres,2pl", "refused: the polite شما, one person, with a plural noun"],
  ["several", "shoma>3:nsubj *daneshju>3:xcomp *budan,pres,2pl", "to several people: the noun with no plural ending"],
  ["several-plural", "shoma>3:nsubj *daneshju,pl>3:xcomp *budan,pres,2pl", "to several people: a plural noun"],
  ["polite-3", "ishan.formal>3:nsubj *daneshju>3:xcomp *budan,pres,3pl", "of one person politely: a singular noun"],
  ["refused/polite-3-plural", "ishan.formal>3:nsubj *daneshju,pl>3:xcomp *budan,pres,3pl", "refused: the polite ایشان, one person, with a plural noun"],
  ["several-3-plural", "ishan>3:nsubj *daneshju,pl>3:xcomp *budan,pres,3pl", "of several people: a plural noun"],
  ["name", "ishan.formal>3:nsubj *kaveh>3:xcomp *budan,pres,3pl", "of one person politely: a name"],
  ["refused/name", "ishan>3:nsubj *kaveh>3:xcomp *budan,pres,3pl", "refused: a name said of several people"],
] as const;
for (const [key, spec, why] of PREDICATES) out += `| ${why} | ${phrase(`predicate/${key}`, spec).text} |\n`;
out += `\n## What the rules refuse\n\n| | |\n|---|---|\n`;
const refused = [
  ["after", "*raftan,past,1sg man>1:nsubj", "A subject after its verb: a subject stands before its head (`at: before`)."],
  ["two-subjects", "man>3:nsubj to>3:nsubj *raftan,past,1sg", "Two subjects marking two persons on one verb: the person is marked twice."],
] as const;
for (const [key, spec, why] of refused) out += `| ${phrase(`refused/${key}`, spec).text} | ${why} |\n`;

out += `
## Heads found by the merge

A course's tokens may state no head: core \`findHeads\` finds them by the same merge. A word attaches onto another by a
relation of its part of speech's \`on\` only where the two, merged, are what the sentence writes and the head marks a value
the word decides: its person and number, never one its part of speech brings of itself (a noun's third person). A subject
that two heads would take (a verb and the subjunctive after it: من می\u200cخواهم بخرم; two clauses: من خسته هستم اما شاد هستم)
is stated on its token in the source (\`n\`, \`head\`, \`rel\`), to the first finite verb. Each row is a course sentence's
tokens.

| sentence | the words | found | unsettled |
|---|---|---|---|
`;
const FOUND = [
  ["s.day.1", "man *dashtan,pres,1sg", "the verb's ending marks its subject"],
  ["copula", "u *budan,pres,3sg.zero", "a third person: the copula's zero marks it"],
  ["want", "man mi,*khastan,pres,1sg subj,*kharidan,pres,1sg", "a subject before a verb and its subjunctive: unsettled"],
  ["frame-both", "*ali *ketab *dashtan,pres,3sg", "an object with no را stands next to its verb, and a name is none: the subject before it"],
  ["frame-ra", "*ali *ketab ra *gereftan,past,3sg.zero", "an object with را"],
  ["frame-to", "man *ketab ra be *ali *dadan,past,1sg", "who gets it, by be"],
  ["frame-list", "man yek *baradar va yek *khahar *dashtan,pres,1sg", "a list is one object, left open"],
] as const;
for (const [id, spec, why] of FOUND) {
  const words = parsePhrase(spec);
  const r = findHeads(lang.value, words, { spellings: false });
  vectors.push({ id: `find-heads/fa/${id}`, op: "find-heads", args: { lang: "fa", words, spellings: false }, expected: r.ok ? { ok: true, value: r.value } : { ok: false, error: r.error }, note: `${id}: ${why}.` });
  if (!r.ok) {
    out += `| ${id} | \`${spec}\` | ✗ ${r.error.kind} | |\n`;
    continue;
  }
  const joined = words.map((w) => {
    const f = r.value.found.find((x) => x.n === w.n);
    return f === undefined ? w : { ...w, head: f.head, rel: f.rel };
  });
  const made = realisePhrase(lang.value, joined);
  const text = made.ok ? spelled(made.value) : `\`${spec}\``;
  const found = r.value.found.map((x) => `${String(x.n)} → ${String(x.head)} ${x.rel}`).join(", ");
  const unsettled = r.value.unsettled.map((x) => `${String(x.n)}: ${x.heads.map((h) => `${String(h.head)} ${h.rel}`).join(" or ")}`).join("; ");
  out += `| ${id}: ${why} | ${text} | ${found || "none"} | ${unsettled} |\n`;
}

out += `
## Left out, left unmarked

What the prompt does not decide, the learner may choose (ADR 0085): the phrase says what a sentence may leave out (core
\`phraseVariants\`, language.yaml \`drop\` and \`unmarked\`), and the one merge makes each variant. A subject pronoun may be
left out, since the verb's ending says its person; a noun subject never is. An inanimate plural subject may take a singular
verb (Yousef p. 178: the preferred one; a plural not wrong); an animate plural may not (a noun's \`Animacy\`, stored on the
animate ones, inanimate by default). Nabu's \`nabu variants ../courses/fa --write\` adds them to the accept sets. Every row is REVIEW.

| phrase | the variants |
|---|---|
`;
const VARIANTS = [
  ["drop-past", "man>2:nsubj *raftan,past,1sg", "a verb's ending says I"],
  ["drop-copula", "u>2:nsubj *budan,pres,3sg.zero", "the copula says he or she"],
  ["inanimate", "*ketab,pl>2:nsubj *budan,pres,3pl", "the books: a singular verb too"],
  ["animate", "*bachche,pl>2:nsubj *amadan,past,3pl", "the children: the plural only"],
] as const;
for (const [id, spec, why] of VARIANTS) {
  const words = parsePhrase(spec);
  const r = phraseVariants(lang.value, words, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ dropped: x.dropped, left: x.left, alike: x.alike, words: x.words.map((w) => ({ n: w.n, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-variants/fa/${id}`, op: "phrase-variants", args: { lang: "fa", words, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const made = realisePhrase(lang.value, words, { spellings: false });
  const self = made.ok ? spelled(made.value) : "✗";
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  out += `| ${self}: ${why} | ${text} |\n`;
}

out += `
## A subject swapped

A subject put in another's place (core \`swapsAt\`, ADR 0171) is never the same person as an object of its clause, free or
joined to its verb, nor the subject another clause has, nor a reflexive (ADR 0183, #601).

| phrase | the swaps |
|---|---|
`;
const SWAPS = [
  ["polite", "man>3:nsubj *daneshju>3:xcomp *budan,pres,1sg", "I am a student: either شما, to several people or politely to one"],
  ["polite-verb", "shoma.formal>2:nsubj *raftan,past,2pl", "you (politely) went: never the plain شما, which would write the same line"],
  ["name", "ishan.formal>3:nsubj kaveh>3:xcomp *budan,pres,3pl", "he (politely) is Kaveh: anyone who is one person, never we or they"],
  ["contrast", "ma>3:nsubj mard *budan,pres,1pl shoma>6:nsubj zan *budan,pres,2pl", "we are men, you are women: never shoma, and never khod, a reflexive"],
  ["object", "man>4:nsubj ba to *raftan,past,1sg", "I went with you: never to or shoma"],
] as const;
for (const [id, spec, why] of SWAPS) {
  const words = parsePhrase(spec);
  const r = swapsAt(lang.value, words, 1, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ lexeme: x.lexeme, words: x.words.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-swaps/fa/${id}`, op: "phrase-swaps", args: { lang: "fa", words, n: 1, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  out += `| ${id}: ${why} | ${text} |\n`;
}

writeNote("fa", "phrases", out);
writeVectors("realise-fa-phrases", {
      $comment:
        "Persian subjects marking their person and number on their verb or copula (merging across words, `marks`), heads found by the merge (`find-heads`), and left out or left unmarked (`phrase-variants`); languages/fa/notes/phrases.md, written with these by tools/notes/fa-phrases.ts. Every form is REVIEW.",
      vectors,
    });
console.log(`${String(vectors.length)} vectors`);

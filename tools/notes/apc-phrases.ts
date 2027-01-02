/**
 * Lebanese Arabic phrases (merging across words: languages/apc's `phrase`, one merge, ADR 0158 carried to phrases): a
 * subject marks its person, gender and number on its verb and its gender and number on a predicate; an adjective agrees
 * with its noun. Writes the tables a reviewer reads, languages/apc/notes/phrases.md, and the vectors that pin them,
 * vectors/realise-apc-phrases.json. Run after changing the rules (and after a reviewer has
 * checked the change):
 *   node tools/notes/apc-phrases.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LanguageDeclaration, Lexicon } from "../../engine/src/index.ts";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, findHeads, phraseVariants, putsAt, realisePhrase, spell, swapsAt, type PhraseRealisedWord, type PhraseWord } from "../../engine/src/index.ts";
import { readOrthography, writeNote, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(readFileSync(`${ROOT}/languages/apc/language.yaml`, "utf8")) as LanguageDeclaration;
const lexicon = parse(readFileSync(`${ROOT}/languages/apc/lexemes.yaml`, "utf8")) as Lexicon;
const arabicProfile = readOrthography("apc-Arab/standard");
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
  `<bdi lang="apc-Arab" dir="rtl">${words.map((w) => spell(arab.value, w.realisation.form).spelling).join(" ")}</bdi>`;

/** A phrase realised and spelled, pinned as a vector under `id`; an error as ✗ and its kind. */
const phrase = (id: string, spec: string): { text: string; words?: readonly PhraseRealisedWord[] } => {
  const words = parsePhrase(spec);
  const r = realisePhrase(lang.value, words);
  const args = { lang: "apc", words };
  if (!r.ok) {
    vectors.push({ id: `realise/apc/phrase/${id}`, op: "realise-phrase", args, expected: { ok: false, error: r.error }, note: `${spec}: ${r.error.kind}.` });
    const e = r.error.kind === "word" ? r.error.error : r.error;
    const what = [e.kind, "feature" in e ? e.feature : undefined, "lexemes" in e ? `(${e.lexemes.map(short).join(", ")})` : undefined, "lexeme" in e ? short(e.lexeme) : undefined, "at" in e ? `(at ${String(e.at)})` : undefined, "missing" in e ? e.missing.join(" ") : undefined];
    return { text: `✗ ${what.filter((x) => x !== undefined).join(" ")}` };
  }
  const text = spelled(r.value);
  vectors.push({
    id: `realise/apc/phrase/${id}`,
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
  ["ana", "I"],
  ["enta", "you (a man)"],
  ["enti", "you (a woman)"],
  ["huwwe", "he"],
  ["hiyye", "she"],
  ["nehna", "we"],
  ["ento", "you (several)"],
  ["henne", "they"],
  ["el,*ebn,sg", "the son"],
  ["el,*bent,sg", "the daughter"],
  ["el,*wlad,pl.noun", "the children"],
  ["el,*siyyara,pl.sound", "the cars"],
  ["rami", "Rami"],
] as const;
const HEADS = [
  ["past", "ra7, he went: the past's person endings", "*ra7,perf-3ms"],
  ["present", "byru7, he goes: the present's prefixes and endings", "ind,impf-3,*ra7,ms.verb"],
  ["participle", "raye7, going: a participle's gender and number", "*ra7,ptcp,ms"],
  ["predicate", "mni7, well: a predicate's gender and number", "*mni7,ms"],
] as const;
const name = (s: string): string => s.replace(/^(el,)?\*/u, "").replace(/,.*$/u, "");

let out = `# apc phrases: agreement across words (generated)
Written by tools/notes/apc-phrases.ts from languages/apc: never by hand.
Merging across words: each phrase is its words joined by their relations (a token's \`head\` and \`rel\`). One merge: a word
merges onto its head's phrase as a lexeme merges onto its word, by its part of speech's \`on\` in language.yaml's
\`phrase\`. A subject (\`nsubj\`) has its person, gender and number marked on its verb (\`marks\`): the verb takes them, by
\`mergeFor\`, in place of the person lexemes it was given (Kline 2022, p. 26, 60, 95-104). A participle or an adjective that is
its predicate takes its gender and number alone: it says no person. A subject may stand before or after its verb. A noun or a
name heads a third person's phrase (\`realises: {Person: '3'}\`). Every form is REVIEW.

An adjective (\`amod\`) follows its noun and shares its gender and number (\`agrees\`). An owner (\`nmod:poss\`) follows the
noun it owns, which takes no article (the construct: bet Rami); a pronoun owner is a suffix (poss-1sg …), which brings
\`Person[psor]\`, \`Number[psor]\` and \`Gender[psor]\` onto its noun, never the noun's own person (ADR 0166). The object
suffixes bring \`Person[obj]\` and the rest likewise.

Definiteness (#261, Kline 2022, pp. 11-12; REVIEW): the article (el, hal) is a lexeme that brings \`Definite=Def\`; a noun
or an adjective without it is indefinite (its role's \`default\`). An attributive adjective shares its noun's definiteness
(\`agrees\`): el bet el kbir, bet kbir. So an adjective without the article after a definite noun is no attribute but its
predicate (el bet kbir, the house is big), and \`findHeads\` finds the noun its subject. A noun is definite by its article, a
pronoun suffix (betna 2arib) or a definite owner after it (bet Rami kbir), which bring \`Definite=Def\` onto it; a name is so of
itself, and jeddo and teta as names of relatives. A noun with none of these is no subject of an adjective (\`own\`): bet kbir
is a big house.

Deflected agreement (#474; REVIEW): a plural that names no person takes the plural or the feminine singular alike, on its
verb, its predicate and its adjective (el siyyarat ghalyin, el siyyarat ghalye). Al-Masri (2015), pp. 105 and 140, has a
non-human plural's verb feminine singular; Kline (2022), pp. 11-12, has the plural as the usual adjective for things as for
people, and the feminine singular as possible. So the course may write either (\`unmarked\`'s \`as\`), and the accept sets
take both. A noun names a person where its entry says \`semantic: [person]\` (ADR 0186): its plural takes the plural alone.
A dual takes the plural (#16; Kline 2022, p. 11; REVIEW): yomen mni7in, benten ra7o. Its verb and predicate leave its
number for the plural (\`unmarked\`), and its adjective is plural (\`as\`); never the singular.
Not stated: the feminine plural in -at (Kline p. 12, for a few nouns; Al-Masri p. 24), which the course does not teach.

To try one, open Nabu's phrase explorer in debug mode (the course's Data pages link it), or write the phrase in this page's
shorthand into its address: \`#/apc/apc-Arab/standard/phrases/w=ana>2:nsubj *ra7,perf-3ms\` (words apart by spaces, each
its lexemes apart by commas, the base marked *, then \`>head:rel\`).
`;
for (const [key, title, head] of HEADS) {
  out += `\n## ${title}\n\n| subject | | the phrase | the head |\n|---|---|---|---|\n`;
  for (const [s, gloss] of SUBJECTS) {
    const r = phrase(`${key}/${name(s)}`, `${s}>2:nsubj ${head}`);
    out += `| ${name(s)} | ${gloss} | ${r.text} | ${how(r.words?.[1])} |\n`;
  }
}
out += `\n## Adjectives and owners\n\n| | the phrase | the adjective or owner |\n|---|---|---|\n`;
const NOUNS = [
  ["bet", "a house, big", "*bet,sg *kbir,ms>1:amod"],
  ["siyyara", "a car, big: the feminine", "*siyyara,sg *kbir,fs>1:amod"],
  ["bent", "a daughter, little: the feminine", "*bent,sg *zghir,fs>1:amod"],
  ["wlad", "children, well: the plural", "*wlad,pl.noun *mni7,pl>1:amod"],
  ["poss", "Rami's house: the construct", "*bet,sg rami>1:nmod:poss"],
  ["definite", "the big house: the article on both", "el,*bet,sg el,*kbir,ms>1:amod"],
  ["things", "cars, good: the plural", "*siyyara,pl.sound *mni7,pl>1:amod"],
  ["things-feminine", "cars, good: the feminine singular, as a plural that names no person may take", "*siyyara,pl.sound *mni7,fs>1:amod"],
  ["things-definite", "the good cars, in the feminine singular", "el,*siyyara,pl.sound el,*mni7,fs>1:amod"],
] as const;
for (const [key, gloss, spec] of NOUNS) {
  const r = phrase(`noun/${key}`, spec);
  out += `| ${gloss} | ${r.text} | ${how(r.words?.[1])} |\n`;
}
out += `\n## Prepositions and determiners\n\nA preposition (\`case\`) stands before its noun, which may be definite or not and does not change (Kline 2022, p. 50); so\ndoes a determiner (\`det\`). The article brings \`Definite=Def\` onto its noun from a word of its own (Arabizi el bet) as it\ndoes inside one word (البيت), and so does a preposition written with it (3al bet), whose token states \`det\` (#560).\nREVIEW.\n\n| | the phrase |\n|---|---|\n`;
const PREPOSITIONS = [
  ["indefinite", "b>2:case *bet,sg", "a preposition before an indefinite noun"],
  ["definite", "ma3>2:case el,*bent,sg", "before a definite noun"],
  ["name", "men>2:case beirut", "before a name"],
  ["article-apart", "el>2:det *bet,sg el>4:det *kbir,ms>2:amod", "the article a word apart, on the noun and its adjective"],
  ["with-article", "*3a,el>2:det *bet,sg el>4:det *kbir,ms>2:amod", "a preposition written with the article"],
  ["kell", "kell>2:det *yom,sg", "a determiner that brings no definiteness"],
  ["refused/after", "*bet,sg b>1:case", "refused: a preposition after its noun"],
  ["refused/article-apart", "*bet,sg el>3:det *kbir,ms>1:amod", "refused: an attribute with the article, a word apart, after a noun without it"],
] as const;
for (const [key, spec, why] of PREPOSITIONS) out += `| ${why} | ${phrase(`preposition/${key}`, spec).text} |\n`;

out += `\n## What the rules refuse\n\n| | |\n|---|---|\n`;
const refused = [
  ["agreement", "*siyyara,sg *kbir,ms>1:amod", "An adjective that does not agree: a car is feminine, kbir masculine."],
  ["adjective-before", "*kbir,ms>2:amod *bet,sg", "An adjective before its noun: it follows it (`at: after`)."],
  ["two-subjects", "ana>3:nsubj enta>3:nsubj *ra7,perf-3ms", "Two subjects marking two persons on one verb: the person is marked twice."],
  ["people-feminine", "*wlad,pl.noun *mni7,fs>1:amod", "A feminine singular beside a plural that names people: children are people."],
  ["things-masculine", "*siyyara,pl.sound *mni7,ms>1:amod", "A masculine singular beside a plural: neither the plural nor the feminine singular."],
  ["bare-definite", "*bet,sg el,*kbir,ms>1:amod", "An attribute with the article after a noun without it: a house is indefinite."],
] as const;
for (const [key, spec, why] of refused) out += `| ${phrase(`refused/${key}`, spec).text} | ${why} |\n`;

out += `
## Heads found by the merge

A course's tokens may state no head: core \`findHeads\` finds them by the same merge. A word attaches onto another by a
relation of its part of speech's \`on\` only where the two, merged, are what the sentence writes and the head marks a value
the word decides. Where two heads would take a word (two predicates joined by w or aw, a subject in two clauses, a name
called beside a pronoun: Rami, enta jou3an?, a time or place noun beside the subject: el ta2s 7elo el yom), the course
states it on its token (\`n\`, \`head\`, \`rel\`; the time or place noun \`obl\`, an ordinal's noun \`nmod\`). Each row is a
course sentence's tokens.

| sentence | the words | found | unsettled |
|---|---|---|---|
`;
const FOUND = [
  ["s.past.1", "*ra7,perf-1sg", "a verb with no subject: nothing to find"],
  ["ana-ra7t", "ana *ra7,perf-1sg", "the verb's ending marks its subject"],
  ["hiyye-lebneniyye", "hiyye *lebnene,fs", "a predicate's gender and number mark its subject"],
  ["frame-obj", "*akal,perf-3ms el,*khebz,sg", "bread is eaten, and a transitive verb's subject stands before it: the object"],
  ["frame-both", "*bent,sg,poss-1sg *akal,perf-3fs *laban,sg", "the subject before, the object after"],
  ["frame-time", "*akal,perf-3ms el,*yom,sg", "today is not eaten: no object, the noun says when"],
  ["frame-obl", "*sami *ra7,perf-3ms 3a,el,*shoghl,sg", "where to, by the preposition its slot takes"],
  ["frame-case", "*sami *ra7,perf-3ms b,el,*siyyara,sg", "a noun with another preposition is neither the subject nor where to"],
  ["frame-clitic", "*nour *shef,perf-3fs,obj-3ms", "the ending is the object"],
  ["frame-owner", "*shereb,perf-3ms *fenjen,sg *teta,sg", "a noun after a bare one is its owner, no argument"],
  ["bet-kbir", "*bet,sg *kbir,ms", "a big house: a noun nothing makes definite is no subject of an adjective, and an attribute is read off its place (`placeHeads`)"],
  ["ebn-ra7", "*ebn,sg *ra7,perf-3ms", "a noun beside a verb that may leave its subject out, by the verb's frame (ADR 0186)"],
  ["el-bet-kbir", "el,*bet,sg *kbir,ms", "a bare adjective after a definite noun: its predicate, the noun its subject"],
  ["el-siyyarat-mni7a", "el,*siyyara,pl.sound *mni7,fs", "a feminine singular predicate beside a plural that names no person: the plural its subject"],
  ["el-wlad-mni7a", "el,*wlad,pl.noun *mni7,fs", "the same beside a plural that names people: not its subject"],
  ["el-bet-el-kbir", "el,*bet,sg el,*kbir,ms", "the article on both: an attribute, or a definite predicate (the house is the big one): neither is found"],
  ["el-apart", "el *bet,sg *kbir,ms", "the article a word apart (Arabizi): the noun it stands before is as definite"],
  ["el-apart-both", "el *bet,sg el *kbir,ms", "the same on both: an attribute"],
  ["poss-kbir", "*bet,sg,poss-1pl *2arib,ms", "a noun with its owner's suffix is definite: the subject"],
  ["name-owner", "*bet,sg *rami *kbir,ms", "a noun a name owns is definite: the subject, never the name"],
  ["ordinal", "*tene,ms *marra,sg", "an ordinal before its noun: no predicate"],
  ["two-nouns", "hayda *zalame,sg *7elo,ms", "an adjective right after a noun nothing makes definite describes it, and is said of no other word"],
  ["preposition", "ana *fadi,ms ba3d el,*dohr,sg", "a noun after a preposition is no subject"],
] as const;
for (const [id, spec, why] of FOUND) {
  const words = parsePhrase(spec);
  const r = findHeads(lang.value, words, { spellings: false });
  vectors.push({ id: `find-heads/apc/${id}`, op: "find-heads", args: { lang: "apc", words, spellings: false }, expected: r.ok ? { ok: true, value: r.value } : { ok: false, error: r.error }, note: `${id}: ${why}.` });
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
## Left out

What the prompt does not decide, the learner may choose (ADR 0085): the phrase says what a sentence may leave out (core
\`phraseVariants\`, language.yaml \`drop\`), and the one merge makes each variant. A subject pronoun may be left out before a
verb that says its person; never before the w of a circumstance ("while"; Kline 2022, p. 177), and never beside a participle or an adjective, which say none (ana ray7a, ana fer7ane); a noun
subject never is. A plural that names no person has its verb, predicate or adjective in the plural or the feminine singular
(#474). A composed sentence (\`open\`, ADR 0171), which no persons tag decides, takes either gender after ana. Nabu's \`nabu variants ../courses/apc --write\` adds them to the accept sets. Every row is REVIEW.

| phrase | the variants |
|---|---|
`;
const VARIANTS = [
  ["drop-past", "ana>2:nsubj *ra7,perf-1sg", "the past's ending says I"],
  ["drop-present", "hiyye>2:nsubj ind,impf-3fs,*ra7", "the present's prefix says she"],
  ["participle", "ana>2:nsubj *ra7,ptcp,fs", "a participle says no person: the pronoun stays"],
  ["predicate", "hiyye>2:nsubj *lebnene,fs", "a predicate says no person: the pronoun stays"],
  ["noun", "*bent,sg>2:nsubj *ra7,perf-3fs", "a noun subject stays"],
  // The circumstance, "while" (Kline 2022, p. 177): the w of ana w 3am ekol follows its subject, which stays.
  ["circumstance", "*de22,perf-3fs hiyye>1:nsubj w>5:cc 3am sub,impf-3fs,*natar", "a pronoun before the w of a circumstance stays"],
  ["circumstance-joined", "*wesel,perf-3fs hiyye>1:nsubj w,*ta3ban,fs", "the same where the w is written with the next word (وتعبانة)"],
  ["circumstance-apart", "*de22,perf-3fs hiyye>1:nsubj", "without it, the past's ending says she"],
  // Deflected agreement (#474): both ways, whichever the phrase was written in.
  ["things-past", "*siyyara,pl.sound>2:nsubj *ra7,perf-3pl", "a plural that names no person: its verb plural or feminine singular"],
  ["things-past-feminine", "*siyyara,pl.sound>2:nsubj *ra7,perf-3fs", "the same, written in the feminine singular"],
  ["things-present", "*siyyara,pl.sound>2:nsubj ind,impf-3,*ra7,pl.verb", "the present"],
  ["things-participle", "*siyyara,pl.sound>2:nsubj *ra7,ptcp,pl", "a participle"],
  ["things-predicate", "el,*siyyara,pl.sound>2:nsubj *mni7,pl", "a predicate"],
  ["things-adjective", "*siyyara,pl.sound *mni7,pl>1:amod", "an adjective"],
  ["things-adjective-feminine", "el,*siyyara,pl.sound el,*mni7,fs>1:amod", "an adjective with the article, written in the feminine singular"],
  ["things-both", "el,*siyyara,pl.sound>3:nsubj el,*mni7,pl>1:amod *ra7,perf-3pl", "an adjective and a verb, each either way"],
  ["people", "*wlad,pl.noun>2:nsubj *ra7,perf-3pl", "a plural that names people: the plural alone"],
  ["people-adjective", "*wlad,pl.noun *mni7,pl>1:amod", "its adjective too"],
  ["thing", "*siyyara,sg>2:nsubj *ra7,perf-3fs", "one thing: its own gender"],
  // A dual takes the plural (#16; Kline 2022, p. 11).
  ["dual-adjective", "*yom,dual *mni7,pl>1:amod", "a dual: its adjective is plural"],
  ["dual-adjective-definite", "el,*yom,dual el,*mni7,pl>1:amod", "with the article"],
  ["dual-predicate", "el,*yom,dual>2:nsubj *mni7,pl", "a dual's predicate"],
  ["dual-past", "*bent,dual>2:nsubj *ra7,perf-3pl", "a dual's verb"],
  ["dual-present", "*bent,dual>2:nsubj ind,impf-3,*ra7,pl.verb", "the present"],
  ["dual-participle", "*bent,dual>2:nsubj *ra7,ptcp,pl", "a participle"],
  ["dual-singular", "*yom,dual *mni7,ms>1:amod", "never the singular"],
  ["dual-verb-singular", "*bent,dual>2:nsubj *ra7,perf-3fs", "nor on its verb"],
  // A composed sentence (ADR 0171) has no persons tag: ana leaves the speaker's gender open, so its predicate takes both.
  ["open-predicate", "ana>2:nsubj *fer7an,fs", "composed (open): ana says no gender, so the predicate takes either", true],
  ["open-past", "ana>2:nsubj *ra7,perf-1sg", "composed (open): the past's I says no gender, so nothing more", true],
  ["open-she", "hiyye>2:nsubj *lebnene,fs", "composed (open): hiyye says her gender, so nothing more", true],
] as const;
for (const [id, spec, why, open] of VARIANTS.map((v) => [v[0], v[1], v[2], v[3] === true] as const)) {
  const words = parsePhrase(spec);
  const r = phraseVariants(lang.value, words, { spellings: false, ...(open && { open: true }) });
  const shown = r.ok ? r.value.map((x) => ({ dropped: x.dropped, left: x.left, alike: x.alike, words: x.words.map((w) => ({ n: w.n, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-variants/apc/${id}`, op: "phrase-variants", args: { lang: "apc", words, spellings: false, ...(open && { open: true }) }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const made = realisePhrase(lang.value, words, { spellings: false });
  const self = made.ok ? spelled(made.value) : "✗";
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  out += `| ${self}: ${why} | ${text} |\n`;
}

out += `
## Another noun in a noun's place

A lexical swap (\`putsAt\`, ADR 0171): what agrees is made again. A noun the lexicon gives no plural is not put in a
plural's place: the broken plural's zero would leave it as its singular is (Nabu #579). A noun only
ever plural (class \`plural-only\`) is not put in a singular's, where nothing would make what agrees with it plural.

| in | offered | made |
|---|---|---|
`;
const PUTS = [
  ["plural", "el,*tyeb,pl.noun>2:nsubj *rkhis,fs", 1, ["jeddo", "khamis", "dafter", "wlad"], "clothes: a plural the class gives (dafeter) or a word cited as one (wlad), never grandpa or Thursday"],
  ["plural-owned", "*tyeb,pl.noun,poss-2fs>2:nsubj *7elo,fs", 1, ["jeddo", "khamis", "dafter"], "the same with an owner's ending, which writes letters of its own"],
  ["singular", "*fostan,sg,poss-1sg>2:nsubj *zghir,ms", 1, ["bet", "wlad", "masari"], "a singular: never a noun that is only ever plural (Katantra #24)"],
  ["passive", "el,*beb,sg>2:nsubj *sakkar,ptcp,ms,pass", 1, ["shebbek", "mudir"], "a passive participle's subject is what is shut (`alternations`): a window, and the boss is absurd"],
] as const;
for (const [id, spec, n, offered, why] of PUTS) {
  const words = parsePhrase(spec);
  const lexemes = offered.map((o) => `lexeme:${o}`);
  const r = putsAt(lang.value, words, n, lexemes, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ lexeme: x.lexeme, ...(x.absurd === true && { absurd: true }), words: x.words.map((w) => ({ n: w.n, lexemes: w.lexemes, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-puts/apc/${id}`, op: "phrase-puts", args: { lang: "apc", words, n, lexemes, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => `${spelled(x.words)}${x.absurd === true ? " (absurd)" : ""}`).join("<br>");
  const made = realisePhrase(lang.value, words);
  out += `| ${made.ok ? spelled(made.value) : "✗"}, word ${String(n)}: ${why} | ${offered.map((o) => `\`${o}\``).join(", ")} | ${text} |\n`;
}

out += `
## A subject swapped

A subject put in another's place (core \`swapsAt\`, ADR 0171) is never the same person as an object of its clause, free or
joined to its verb, nor the subject another clause has, nor a reflexive (ADR 0183, #601).

| phrase | the swaps |
|---|---|
`;
const SWAPS = [
  ["obj-1pl", "huwwe>2:nsubj ind,impf-3,*shal,ms.verb,obj-1pl", "he carries us: never ana or nehna"],
  ["obj-2ms", "huwwe>2:nsubj ind,impf-3,*shal,ms.verb,obj-2ms", "he carries you: never enta, enti or ento"],
  ["another-verb", "*katab,perf-3fs,la-1sg enno hiyye>4:nsubj *fer7an,fs", "at 3, she wrote to me that she is happy: ana and nehna too, for me is another verb's", 3],
  ["obj-3ms", "ana>2:nsubj ind,impf-1sg,*shal,obj-3ms", "I carry him: huwwe too, another man"],
] as const;
for (const [id, spec, why, at = 1] of SWAPS as readonly (readonly [string, string, string, number?])[]) {
  const words = parsePhrase(spec);
  const r = swapsAt(lang.value, words, at, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ lexeme: x.lexeme, words: x.words.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-swaps/apc/${id}`, op: "phrase-swaps", args: { lang: "apc", words, n: at, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  out += `| ${id}: ${why} | ${text} |\n`;
}

writeNote("apc", "phrases", out);
writeVectors("realise-apc-phrases", {
      $comment:
        "Lebanese Arabic subjects marking their person, gender and number on their verb and their gender and number on a predicate, adjectives agreeing with their noun, the construct (merging across words), heads found by the merge (`find-heads`), and subject pronouns left out (`phrase-variants`); languages/apc/notes/phrases.md, written with these by tools/notes/apc-phrases.ts. Every form is REVIEW.",
      vectors,
    });
console.log(`${String(vectors.length)} vectors`);

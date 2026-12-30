/**
 * South Tyrolean phrases (merging across words: languages/bar's `phrase`, one merge, ADR 0158 carried to phrases): a
 * subject marks its person and number on its verb; an article and an adjective take their noun's gender, number and
 * case; a preposition governs its noun's case. Writes the tables a reviewer reads, languages/bar/notes/phrases.md, and the
 * vectors that pin them, vectors/realise-bar-phrases.json. Run after changing the rules (and
 * after a reviewer has checked the change):
 *   node tools/notes/bar-phrases.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LanguageDeclaration, Lexicon } from "../../engine/src/index.ts";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, disagreements, findHeads, phraseVariants, putsAt, realisePhrase, spell, swapsAt, type PhraseRealisedWord, type PhraseWord } from "../../engine/src/index.ts";
import { readOrthography, writeNote, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(readFileSync(`${ROOT}/languages/bar/language.yaml`, "utf8")) as LanguageDeclaration;
const lexicon = parse(readFileSync(`${ROOT}/languages/bar/lexemes.yaml`, "utf8")) as Lexicon;
const profile = readOrthography("bar-Latn/moser");
const lang = compileLanguage(declared, lexicon);
const notation = declared.notation ?? { sets: {} };
const latn = compileSpeller(profile, notation);
if (!lang.ok || !latn.ok) throw new Error(JSON.stringify([lang, latn].flatMap((r) => (r.ok ? [] : r.error))));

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
const spelled = (words: readonly PhraseRealisedWord[]): string => `<bdi lang="bar-Latn-IT">${words.map((w) => spell(latn.value, w.realisation.form).spelling).join(" ")}</bdi>`;

/** A phrase realised and spelled, pinned as a vector under `id`; an error as ✗ and its kind. */
const phrase = (id: string, spec: string): { text: string; words?: readonly PhraseRealisedWord[] } => {
  const words = parsePhrase(spec);
  const r = realisePhrase(lang.value, words);
  const args = { lang: "bar", words };
  if (!r.ok) {
    vectors.push({ id: `realise/bar/phrase/${id}`, op: "realise-phrase", args, expected: { ok: false, error: r.error }, note: `${spec}: ${r.error.kind}.` });
    const e = r.error.kind === "word" ? r.error.error : r.error;
    const what = [e.kind, "feature" in e ? e.feature : undefined, "lexemes" in e ? `(${e.lexemes.map(short).join(", ")})` : undefined, "lexeme" in e ? short(e.lexeme) : undefined, "at" in e ? `(at ${String(e.at)})` : undefined, "missing" in e ? e.missing.join(" ") : undefined];
    return { text: `✗ ${what.filter((x) => x !== undefined).join(" ")}` };
  }
  const text = spelled(r.value);
  vectors.push({
    id: `realise/bar/phrase/${id}`,
    op: "realise-phrase",
    args,
    expected: { ok: true, value: r.value.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) },
    note: `${spec}.`,
  });
  return { text, words: r.value };
};

/** A word's lexemes after the merge, those it was given and lost named. */
const how = (w: PhraseRealisedWord | undefined): string => {
  if (w === undefined) return "";
  const lexemes = w.lexemes.map((l) => (l.base === true ? `**${short(l.lexeme)}**` : short(l.lexeme))).join(" + ");
  return `${lexemes}${w.removed.length > 0 ? ` (in place of ${w.removed.map(short).join(", ")})` : ""}`;
};

const SUBJECTS = [
  ["*i,nom", "i", "I"],
  ["*du,nom", "du", "you (one, familiar)"],
  ["*er,nom", "er", "he"],
  ["*sie,nom", "sie", "she"],
  ["*mir,nom", "mir", "we"],
  ["*es,nom", "es", "you (several)"],
  ["*sie.pl,nom", "sie", "they"],
  ["*sie.formal,nom", "Sie", "you (polite)"],
  ["*tatte,sg,nom", "Tatte", "dad"],
  ["*kind,pl,nom", "Kinder", "the children"],
] as const;
const HEADS = [
  ["sein", "bin, bisch, isch: sein (to be)", "*sein,pres,1sg"],
  ["hobm", "hon, hosch, hot: hobm (to have)", "*hobm,pres,1sg"],
  ["redn", "red, redsch, redt: a regular verb", "*redn,pres,1sg"],
  ["past", "wor, worsch: sein's past", "*sein,past,1sg"],
] as const;

let out = `# bar phrases: agreement and government across words (generated)
Written by tools/notes/bar-phrases.ts from languages/bar: never by hand.
Merging across words: each phrase is its words joined by their relations (a token's \`head\` and \`rel\`). One merge: a word
merges onto its head's phrase as a lexeme merges onto its word, by its part of speech's \`on\` in language.yaml's
\`phrase\`. Every ruling here is REVIEW (drafted 2026-12-17, for a native reviewer).

- A subject (\`nsubj\`) is nominative (\`as\`) and has its person and number marked on its verb (\`marks\`): the verb takes
  them, by \`mergeFor\`, in place of the person ending it was given. A noun or a name heads a third person's phrase
  (\`realises: {Person: '3'}\`). It stands before or after its verb (V2, questions), so its side is not stated.
- In a copular sentence the subject depends on the copula (sein), whose ending says its person, where UD would hang
  it on the predicate: a departure, as fa's.
- An article (\`det\`) and an adjective before its noun (\`amod\`) take the noun's gender, number and case (\`agrees\`);
  in the plural, number and case alone (di Kinder: the plural shows no gender). The noun marks no case: the article
  does (Weiß 1998, pp. 44–48, for Bavarian as a whole). A predicative adjective (der Wein isch guat) takes none.
- The article brings its definiteness onto its noun's phrase (\`brings\`), and an adjective agrees in it as in the rest:
  the article sets the adjective's strong or weak ending (Weiß 1998, p. 84: roude Haisa, de roudn Haisa). A noun's
  phrase with no article, or with koan or a possessive, is indefinite (\`default\`). The weak endings say Def themselves
  (\`ms.nom.def\`), as UD's Scandinavian adjectives carry Definite; an adjective with a strong one is indefinite by default.
- A preposition (\`case\`) governs its noun's case: its own \`Case\` (UD's convention for a preposition), which its noun's
  phrase must have (\`agrees\`). in and af store both (Acc,Dat: where something is, where it goes); a word fits any of a
  value its base stores.
- Fused forms (afn, mitn, geat's) are one token: the article's n is a lexeme of the preposition's word, so it agrees
  with nothing across words.

To try one, open Nabu's phrase explorer in debug mode (the course's Data pages link it), or write the phrase in this page's
shorthand into its address: \`#/bar/bar-Latn/moser/phrases/w=*i,nom>2:nsubj *sein,pres,1sg\` (words apart by spaces, each
its lexemes apart by commas, the base marked *, then \`>head:rel\`).
`;
for (const [key, title, head] of HEADS) {
  out += `\n## ${title}\n\n| subject | | the phrase | the verb |\n|---|---|---|---|\n`;
  for (const [s, word, gloss] of SUBJECTS) {
    const r = phrase(`${key}/${word}${s.includes("formal") ? "-formal" : s.includes("sie.pl") ? "-pl" : ""}`, `${s}>2:nsubj ${head}`);
    out += `| ${word} | ${gloss} | ${r.text} | ${how(r.words?.[1])} |\n`;
  }
}

out += `\n## The noun phrase: the article takes the noun's values\n\nEach article is given bare: the merge finds its gender, number and case.\n\n| noun | case | the phrase | the article |\n|---|---|---|---|\n`;
const NOUNS = [
  ["tatte", "sg", "Tatte, dad (masculine)"],
  ["mamme", "sg", "Mamme, mum (feminine)"],
  ["kind", "sg", "Kind, child (neuter)"],
  ["tatte", "pl", "Tattn, dads"],
  ["keschtn", "pl", "Keschtn, chestnuts (feminine)"],
  ["kind", "pl", "Kinder, children"],
] as const;
for (const [noun, number, gloss] of NOUNS) {
  for (const c of ["nom", "acc", "dat"] as const) {
    const r = phrase(`np/der/${noun}/${number}/${c}`, `der>2:det *${noun},${number},${c}`);
    out += `| ${gloss} | ${c} | ${r.text} | ${how(r.words?.[0])} |\n`;
  }
}
for (const [noun, number, gloss] of NOUNS.filter(([, number]) => number === "sg")) {
  for (const c of ["nom", "acc", "dat"] as const) {
    const r = phrase(`np/a/${noun}/${number}/${c}`, `a>2:det *${noun},${number},${c}`);
    out += `| ${gloss}, a | ${c} | ${r.text} | ${how(r.words?.[0])} |\n`;
  }
}
out += `\n## The adjective before its noun\n\nGiven bare, as the article. After der, di and 's an adjective takes the weak endings: -e in the nominative singular
and the feminine and neuter accusative, -n elsewhere (Moser 2015: di hålbe Årbit, in eigenen Såck, di gånzn Lehrer). After
a, koan or a possessive it takes the strong ones in the nominative and accusative singular (a guater Wein, a guate Suppe, a
schians Madl: the course's own; Moser: a guater Daggl, an guatn Riacher), -n in the dative; with no article, the strong
plural -e (Weiß 1998, p. 84: roude Haisa). The course writes none after der, in the dative or in the plural yet. Every
form not cited is Claude's (REVIEW).\n\n| before it | noun | case | the phrase | the adjective |\n|---|---|---|---|---|\n`;
const ADJ_NOUNS = [...NOUNS.filter(([, number]) => number === "sg"), NOUNS[5]] as const;
for (const det of ["der", "a", "koan", "mei", ""] as const) {
  for (const [noun, number, gloss] of ADJ_NOUNS) {
    if (det === "a" && number === "pl") continue;
    for (const c of ["nom", "acc", "dat"] as const) {
      const spec = det === "" ? `schian>2:amod *${noun},${number},${c}` : `${det}>3:det schian>3:amod *${noun},${number},${c}`;
      const r = phrase(`np/adj/${det === "" ? "bare" : det}/${noun}/${number}/${c}`, spec);
      out += `| ${det === "" ? "nothing" : det} | ${gloss} | ${c} | ${r.text} | ${how(r.words?.[det === "" ? 0 : 1])} |\n`;
    }
  }
}

out += `\n## Prepositions govern the case\n\n| preposition | governs | the phrase |\n|---|---|---|\n`;
const GOVERNED = [
  ["mit", "dative", "dat", "mamme"],
  ["va", "dative", "dat", "tatte"],
  ["bei", "dative", "dat", "oma"],
  ["fir", "accusative", "acc", "tatte"],
  ["um", "accusative", "acc", "kind"],
  ["in", "dative (where)", "dat", "stodt"],
  ["in", "accusative (where to)", "acc", "stodt"],
  ["af", "dative (where)", "dat", "olm"],
  ["af", "accusative (where to)", "acc", "olm"],
] as const;
for (const [p, governs, c, noun] of GOVERNED) {
  const r = phrase(`case/${p}/${c}`, `${p}>3:case der>3:det *${noun},sg,${c}`);
  out += `| ${p} | ${governs} | ${r.text} |\n`;
}

out += `\n## What the rules refuse\n\n| | |\n|---|---|\n`;
const refused = [
  ["mit-acc", "mit>3:case der>3:det *tatte,sg,acc", "mit with an accusative: mit governs the dative."],
  ["fir-dat", "fir>3:case der>3:det *tatte,sg,dat", "fir with a dative: fir governs the accusative."],
  ["gender", "*der,fs.dir>2:det *tatte,sg,nom", "A feminine article before a masculine noun: the article takes its noun's gender."],
  ["number", "*der,ms.nom>2:det *tatte,pl,nom", "A singular article before a plural noun."],
  ["subject-case", "*i,acc>2:nsubj *sein,pres,1sg", "A subject in the accusative: a subject is nominative."],
  ["two-subjects", "*i,nom>3:nsubj *du,nom>3:nsubj *sein,pres,1sg", "Two subjects marking two persons on one verb: the person is marked twice."],
  ["a-pl", "a>3:det schian>3:amod *kind,pl,nom", "a before a plural noun: a has no plural."],
] as const;
for (const [key, spec, why] of refused) out += `| ${phrase(`refused/${key}`, spec).text} | ${why} |\n`;

out += `
## Heads found by the merge

A course's tokens may state no head: core \`findHeads\` finds them by the same merge. A word attaches onto another by a
relation of its part of speech's \`on\` only where the two, merged, are what the sentence writes and the head marks a value
the word decides: its person and number, never one its part of speech brings of itself (a noun's third person). So a
subject is found; an article, an adjective or a preposition is not (agreement proves no head: der stands before any
masculine noun), and a sentence that needs one states it. A subject two verbs would take (Mir essn Brot und trinkn
Milch) is stated on its token in the source (\`n\`, \`head\`, \`rel\`), to the first verb. A noun's \`sg\` brings its number,
which no host marks onto a noun: it is the noun's own, and a noun subject is found (#249). Of two nominatives beside one
verb, the one the verb marks more of is its subject (Sie isch Giulia: the pronoun's person beside the name's number). Of two
alike on either side of sein or hoaßn, the one that refers more plainly is described, the subject, and the other said of it
(\`xcomp\`; language.yaml \`predication\`, ADR 0190): a name (Hannes isch mei Bruader, Mei Bruader isch der Hannes: Hannes
in both), else a noun with the definite article, else the first; beside hoaßn only a name is said. Two on one side
(der Herr Gruber isch do) stay unsettled. Each row is a course sentence's tokens.

| sentence | the words | found | unsettled |
|---|---|---|---|
`;
const FOUND = [
  ["s.u02.2", "*i,nom *sein,pres,1sg va *bozn,sg,dat", "the verb's ending marks its subject"],
  ["s.u02.4", "*sein,pres,2sg *du,nom va *brixn,sg,dat", "a subject after its verb, in a question"],
  ["s.u04.4", "*mir,nom *essn,pres,1pl *brot,sg,acc und *trinkn,pres,1pl *milch,sg,acc", "a subject before two verbs: unsettled"],
  ["s.u04.4-stated", "*mir,nom>2:nsubj *essn,pres,1pl *brot,sg,acc und *trinkn,pres,1pl *milch,sg,acc", "stated under the first verb: shared with the second"],
  ["s.u01.34", "*sie,nom *sein,pres,3sg *giulia,sg,nom", "a pronoun and a name beside sein: the pronoun's person proves it"],
  ["s.u03.4", "*hannes,sg,nom *sein,pres,3sg *mei,ms.nom *bruader,sg,nom", "a name and a noun beside sein: the name is described"],
  ["name-after-sein", "*mei,ms.nom *bruader,sg,nom *sein,pres,3sg *der,ms.nom *hannes,sg,nom", "the name after the verb (Mei Bruader isch der Hannes): still the one described"],
  ["s.cv07.3", "*mei,fs.dir *freindin,sg,nom *hoaßn,pres,3sg *giulia,sg,nom", "who is called, and the name, which is the predicate of hoaßn wherever it stands"],
  ["s.cv01.13", "*der,ms.nom *herr,sg,nom *gruber,sg,nom *sein,pres,3sg do", "a title and a name on one side of sein: unsettled"],
  ["frame-obj", "*i,nom *essn,pres,1sg *der,ns.dir *brot,sg,acc", "the object by its case"],
  ["frame-aux", "*i,nom *hobm,pres,1sg *der,ns.dir *brot,sg,acc *essn,ptcp", "the object is the participle's, not the auxiliary's"],
  ["frame-dative", "*i,nom *helfn,pres,1sg *der,ms.obl *tatte,sg,dat", "whom one helps stands in the dative"],
  ["frame-where", "*i,nom *gian,pres,1sg in *der,fs.dir *schual,sg,acc", "where to, by its preposition"],
] as const;
for (const [id, spec, why] of FOUND) {
  const words = parsePhrase(spec);
  const r = findHeads(lang.value, words, { spellings: false });
  vectors.push({ id: `find-heads/bar/${id}`, op: "find-heads", args: { lang: "bar", words, spellings: false }, expected: r.ok ? { ok: true, value: r.value } : { ok: false, error: r.error }, note: `${id}: ${why}.` });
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
## An adjective its article refuses

Agreement finds no head, so an adjective in the wrong form finds none and nothing says so: ten of Nabu's gates had the
strong ending after *der*, *di* or *'s* (nabu#770). Between an article or a preposition and its noun an adjective can only be
the noun's, and core \`disagreements\` names one those two refuse.

| the words | refused |
|---|---|
`;
for (const [id, spec, why] of [
  ["strong-after-s", "*der,ns.dir *kloan,ns.dir *haus,sg,nom", "'s kloans Haus: strong after the definite article"],
  ["weak-after-s", "*der,ns.dir *kloan,fn.dir.def *haus,sg,nom", "'s kloane Haus"],
  ["strong-after-mei", "*mei,ns.dir *kloan,ns.dir *haus,sg,nom", "mei kloans Haus"],
  ["weak-after-mei", "*mei,ns.dir *kloan,fn.dir.def *haus,sg,nom", "mei kloane Haus: weak after a possessive"],
  ["second-of-two", "*der,ns.dir *kloan,fn.dir.def *olt,ns.dir *haus,sg,nom", "the second of two adjectives"],
  ["predicate", "*der,ns.dir *haus,sg,nom *sein,pres,3sg *kloan", "a predicate is outside the phrase"],
] as const) {
  const words = parsePhrase(spec);
  const r = disagreements(lang.value, words, { spellings: false });
  vectors.push({ id: `disagreements/bar/${id}`, op: "disagreements", args: { lang: "bar", words, spellings: false }, expected: r, note: `${id}: ${why}.` });
  out += `| ${why} | ${r.map((x) => `word ${String(x.n)}, ${x.rel} of ${String(x.head)}`).join("; ") || "none"} |\n`;
}

out += `
## Left out

What the prompt does not decide, the learner may choose (ADR 0085): the phrase says what a sentence may leave out (core
\`phraseVariants\`, language.yaml \`drop\`), and the one merge makes each variant. Weiß (1998, pp. 116–133) states for
Bavarian as a whole that the second person's pronoun may be left out where the verb's ending says it (2sg -sd, 2pl -ds;
here -sch, -ts): optional, mostly heard for emphasis. In the first and third person the pronoun stands (Weiß: the clitic and
the full pronoun exclude each other in 3sg; 1pl -ma varies by region, so it is not taken). Tyrolean is not documented on
the point (Moser shows -sch only on verbs): the ruling follows Weiß, REVIEW. So \`drop: {where: {Person: '2'}, at: after}\`:
du and es only, and only after their verb (Wos trinksch? Bisch va Brixn?). A du before its verb (Du bisch miad) stays: left
out there it would be topic drop, which Weiß (pp. 58–60) keeps apart from pro-drop. The course keeps writing the pronoun;
Nabu's \`nabu variants ../courses/bar --write\` adds the variants to the accept sets.

| phrase | the variants |
|---|---|
`;
const VARIANTS = [
  ["du-after", "*sein,pres,2sg *du,nom>1:nsubj va *brixn,sg,dat", "du after its verb: left out"],
  ["es-after", "*redn,pres,2pl *es,nom>1:nsubj", "es (you, several) after its verb: left out"],
  ["du-before", "*du,nom>2:nsubj *sein,pres,2sg miad", "du before its verb: stays (topic drop is not pro-drop)"],
  ["i-after", "*sein,pres,1sg *i,nom>1:nsubj miad", "i after its verb: stays"],
  ["er-after", "*sein,pres,3sg *er,nom>1:nsubj miad", "er after its verb: stays"],
] as const;
for (const [id, spec, why] of VARIANTS) {
  const words = parsePhrase(spec);
  const r = phraseVariants(lang.value, words, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ dropped: x.dropped, left: x.left, alike: x.alike, words: x.words.map((w) => ({ n: w.n, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-variants/bar/${id}`, op: "phrase-variants", args: { lang: "bar", words, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const made = realisePhrase(lang.value, words, { spellings: false });
  const self = made.ok ? spelled(made.value) : "✗";
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  out += `| ${self}: ${why} | ${text} |\n`;
}

out += `
## Another noun in a noun's place

A composed sentence may put another noun in a noun's place (core \`putsAt\`). A singular noun with no article takes only one
of its own class (\`bare\`, #6; REVIEW): a drink for a drink, a food for a food, a day for a day, thirst for hunger, one relative spoken
to for another. One of no class (Dialekt, Marende, Mittog) takes none. After an article, or a preposition that holds one
(afn), any noun of its gender may stand, and a bare plural takes any plural.

| phrase | offered | the puts |
|---|---|---|
`;
const PUTS = [
  ["drink", "*i,nom>2:nsubj *trinkn,pres,1sg *wosser,sg,acc", 3, ["bier", "haus", "brot", "montog"], "a drink: another drink, never i trink Haus"],
  ["weekday", "heint *sein,pres,3sg *mittwoch,sg,nom", 3, ["montog", "tisch", "hunger"], "a day: another day"],
  ["state", "*i,nom>2:nsubj *hobm,pres,1sg *hunger,sg,acc", 3, ["durscht", "kaffee", "hund"], "hunger: thirst"],
  ["address", "danke *oma,sg,nom", 2, ["mamme", "kotz", "milch"], "spoken to: another relative"],
  ["set", "*mir,nom>2:nsubj *essn,pres,1pl *marende,sg,acc", 3, ["frau", "suppe"], "of no class: not swapped"],
  ["article", "*der,ms.nom>2:det *hund,sg,nom *trinkn,pres,3sg", 2, ["bua", "wein"], "with an article: any noun"],
  ["fused", "*af,der,ms.obl>2:case *berg,sg,dat", 2, ["hof", "wein"], "afn holds the article: any noun"],
  ["plural", "*er,nom>2:nsubj *essn,pres,3sg *knedl,pl,acc", 3, ["apfl"], "a bare plural: any noun"],
] as const;
for (const [id, spec, n, offered, why] of PUTS) {
  const words = parsePhrase(spec);
  const lexemes = offered.map((o) => `lexeme:${o}`);
  const r = putsAt(lang.value, words, n, lexemes, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ lexeme: x.lexeme, words: x.words.map((w) => ({ n: w.n, lexemes: w.lexemes, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-puts/bar/${id}`, op: "phrase-puts", args: { lang: "bar", words, n, lexemes, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  const made = realisePhrase(lang.value, words);
  out += `| ${made.ok ? spelled(made.value) : "✗"}, word ${String(n)}: ${why} | ${offered.map((o) => `\`${o}\``).join(", ")} | ${text} |\n`;
}

out += `
## A reflexive is its subject's

mi, di, ins, enk and si (\`Reflex=Yes\`, \`expl:pv\`) are the object of a verb whose subject they name (nabu#698): the first four are
written as the plain pronouns, si is not. One takes its subject's person and number, or, where du or es is left out, the
verb's ending's. Changing the subject changes the reflexive with it; a plain pronoun never stands for the subject itself.
A reflexive is never a subject: it has no nominative.

| | | the phrase |
|---|---|---|
`;
const REFLEXIVES = [
  ["i-mi", "*i,nom>2:nsubj *woschn,pres,1sg *mi,acc>2:expl:pv", "i, mi"],
  ["du-di", "*du,nom>2:nsubj *woschn,pres,2sg *di,acc>2:expl:pv", "du, di"],
  ["er-si", "*er,nom>2:nsubj *woschn,pres,3sg *si,acc>2:expl:pv", "er, si"],
  ["mir-ins", "*mir,nom>2:nsubj *woschn,pres,1pl *ins,acc>2:expl:pv", "mir, ins"],
  ["es-enk", "*es,nom>2:nsubj *woschn,pres,2pl *enk,acc>2:expl:pv", "es, enk"],
  ["sie-si", "*sie.pl,nom>2:nsubj *woschn,pres,3pl *si,acc>2:expl:pv", "sie, si"],
  ["kind-si", "der>2:det *kind,sg,nom>3:nsubj *woschn,pres,3sg *si,acc>3:expl:pv", "a noun, si"],
  ["imp", "*huckn,imp.sg *di,acc>1:expl:pv", "a command: the ending says du"],
  ["i-di", "*i,nom>2:nsubj *woschn,pres,1sg *di,acc>2:expl:pv", "refused: another person's"],
  ["er-mi", "*er,nom>2:nsubj *woschn,pres,3sg *mi,acc>2:expl:pv", "refused: another person's"],
  ["mi-nom", "*mi,nom>2:nsubj *woschn,pres,1sg", "refused: a reflexive has no nominative"],
] as const;
for (const [key, spec, why] of REFLEXIVES) out += `| \`${key}\` | ${why} | ${phrase(`reflexive/${key}`, spec).text} |\n`;
out += `\n| the subject changed | what is made |\n|---|---|\n`;
for (const [id, spec, why] of [
  ["i-mi", "*i,nom>2:nsubj *woschn,pres,1sg *mi,acc>2:expl:pv", "the reflexive goes with it"],
  ["kinder-si", "*sie.pl,nom>2:nsubj *woschn,pres,3pl *si,acc>2:expl:pv", "from si"],
  ["i-siach-di", "*i,nom>2:nsubj *sechn,pres,1sg *du,acc", "a plain di: never du siachsch di, nor es, whose du is one of them"],
] as const) {
  const words = parsePhrase(spec);
  const r = swapsAt(lang.value, words, 1, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ lexeme: x.lexeme, words: x.words.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-swaps/bar/reflexive/${id}`, op: "phrase-swaps", args: { lang: "bar", words, n: 1, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why} (nabu#698).` });
  const made = realisePhrase(lang.value, words);
  out += `| ${made.ok ? spelled(made.value) : "✗"}: ${why} | ${r.ok ? r.value.map((x) => spelled(x.words)).join("<br>") : `✗ ${r.error.kind}`} |\n`;
}

writeNote("bar", "phrases", out);
writeVectors("realise-bar-phrases", {
      $comment:
        "South Tyrolean subjects marking their person and number on their verb, articles and adjectives agreeing with their noun, prepositions governing its case (merging across words: `marks`, `agrees`, `as`), heads found by the merge (`find-heads`), an adjective its article refuses (`disagreements`), and the second person's pronoun left out after its verb (`phrase-variants`, `drop` with `where` and `at`), and another noun in a noun's place, one with no article only within its class (`phrase-puts`, `bare`); languages/bar/notes/phrases.md, written with these by tools/notes/bar-phrases.ts. Every form is REVIEW.",
      vectors,
    });
console.log(`${String(vectors.length)} vectors`);

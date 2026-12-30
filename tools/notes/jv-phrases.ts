/**
 * Javanese subjects and the honour their heads mark (merging across words: languages/jv's `phrase`, one merge, ADR 0158
 * carried to phrases; ADR 0174, answer 6): a subject pronoun stands before its verb or adjective, which takes its
 * counterpart with Polite=Elev where the subject is honoured (`marksOnly`: the head's base swapped by `concept`), and
 * gives one up where it is not. Writes the tables a reviewer reads, languages/jv/notes/phrases.md, and the vectors that pin
 * them, vectors/realise-jv-phrases.json. Run after changing the rules (and after a reviewer has
 * checked the change):
 *   node tools/notes/jv-phrases.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LanguageDeclaration, Lexicon } from "../../engine/src/index.ts";
import { parse } from "yaml";
import { compileLanguage, compileSpeller, findHeads, phraseVariants, putsAt, realisePhrase, spell, type PhraseRealisedWord, type PhraseWord } from "../../engine/src/index.ts";
import { readOrthography, writeNote, writeVectors } from "../sources.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const declared = parse(readFileSync(`${ROOT}/languages/jv/language.yaml`, "utf8")) as LanguageDeclaration;
const lexicon = parse(readFileSync(`${ROOT}/languages/jv/lexemes.yaml`, "utf8")) as Lexicon;
const latinProfile = readOrthography("jv-Latn/pujl");
const javaneseProfile = readOrthography("jv-Java/simplified");
const lang = compileLanguage(declared, lexicon);
const notation = declared.notation ?? { sets: {} };
const latn = compileSpeller(latinProfile, notation);
const java = compileSpeller(javaneseProfile, notation);
if (!lang.ok || !latn.ok || !java.ok) throw new Error(JSON.stringify([lang, latn, java].flatMap((r) => (r.ok ? [] : r.error))));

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
const spelled = (words: readonly PhraseRealisedWord[]): string => {
  const l = words.map((w) => spell(latn.value, w.realisation.form).spelling).join(" ");
  const j = words.map((w) => spell(java.value, w.realisation.form).spelling).join(""); // run together, as the course shows aksara (no word marks)
  return `${l} <bdi lang="jv-Java">${j}</bdi>`;
};

/** A phrase realised and spelled, pinned as a vector under `id`; an error as ✗ and its kind. */
const phrase = (id: string, spec: string): { text: string; words?: readonly PhraseRealisedWord[] } => {
  const words = parsePhrase(spec);
  const r = realisePhrase(lang.value, words);
  const args = { lang: "jv", words };
  if (!r.ok) {
    vectors.push({ id: `realise/jv/phrase/${id}`, op: "realise-phrase", args, expected: { ok: false, error: r.error }, note: `${spec}: ${r.error.kind}.` });
    const e = r.error.kind === "word" ? r.error.error : r.error;
    const what = [e.kind, "feature" in e ? e.feature : undefined, "lexemes" in e ? `(${e.lexemes.map(short).join(", ")})` : undefined, "lexeme" in e ? short(e.lexeme) : undefined, "at" in e ? `(at ${String(e.at)})` : undefined, "missing" in e ? e.missing.join(" ") : undefined];
    return { text: `✗ ${what.filter((x) => x !== undefined).join(" ")}` };
  }
  const text = spelled(r.value);
  vectors.push({
    id: `realise/jv/phrase/${id}`,
    op: "realise-phrase",
    args,
    expected: { ok: true, value: r.value.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) },
    note: `${spec}.`,
  });
  return { text, words: r.value };
};

/** What the head became: its lexemes after the merge, those it was given and lost named. */
const how = (w: PhraseRealisedWord | undefined): string => {
  if (w === undefined) return "";
  const lexemes = w.lexemes.map((l) => (l.base === true ? `**${short(l.lexeme)}**` : short(l.lexeme))).join(" + ");
  return `${lexemes}${w.removed.length > 0 ? ` (in place of ${w.removed.map(short).join(", ")})` : ""}`;
};

const SUBJECTS = [
  ["aku", "I (ngoko)"],
  ["kula", "I (krama)"],
  ["kowe", "you (ngoko lugu)"],
  ["sampeyan", "you (krama lugu)"],
  ["panjenengan", "you, honoured (the alus levels)"],
  ["dheweke", "he, she (ngoko)"],
  ["piyambakipun", "he, she (krama)"],
  ["panjenengane", "he, she, honoured (ngoko)"],
  ["panjenenganipun", "he, she, honoured (krama)"],
] as const;
const HEADS = [
  ["lunga", "go: lunga, kesah, tindak", "lunga"],
  ["mangan", "eat: mangan, nedha, dhahar (the active's nasal prefix)", "av,*mangan"],
  ["turu", "sleep: turu, tilem, saré", "turu"],
  ["lara", "ill: lara, sakit, gerah (an adjective)", "lara"],
  ["krungu", "hear: krungu, midhanget", "krungu"],
] as const;

let out = `# jv subjects and the honour their heads mark (generated)
Written by tools/notes/jv-phrases.ts from languages/jv: never by hand. Merging across words: each phrase is its words joined by their relations (a
token's \`head\` and \`rel\`). One merge: a word merges onto its head's phrase as a lexeme merges onto its word, by its part
of speech's \`on\` in language.yaml's \`phrase\`. A subject pronoun (\`nsubj\`) stands before its verb or adjective and has
its honour marked there (\`marks: {Polite: Polite}\`), for Polite=Elev alone (\`marksOnly\`): its head takes the lexeme of
its \`concept\` that says Polite=Elev (lunga, kesah → tindak), and an honorific head gives itself up for its concept's
other lexeme where the subject is not honoured (kula tindak → kula kesah: the counterpart of its own level the head has
not, the one the merge finds first). A head that honours no one is left as it was given, in the sentence's level
(krama lugu's kesah, ngoko's lunga); a head with no honorific counterpart is left as it is. Every form is REVIEW.
To try one, open Nabu's phrase explorer in debug mode (the course's Data pages link it), or write the phrase in this page's
shorthand into its address: \`#/jv/jv-Latn/pujl/phrases/w=panjenengan>2:nsubj lunga\` (words apart by spaces, each its
lexemes apart by commas, the base marked *, then \`>head:rel\`).

Javanese leaves its subjects out freely, but its verb marks no person: an honorific verb honours whoever it is said of,
you or him alike (panjenengan tindak, panjenenganipun tindak). A subject left out would leave the sentence saying
another thing than its translation (ADR 0085), so the phrase states no \`drop\` and no \`unmarked\` (REVIEW).
`;
for (const [key, title, head] of HEADS) {
  out += `\n## ${title}\n\n| subject | | the phrase | the head |\n|---|---|---|---|\n`;
  for (const [s, gloss] of SUBJECTS) {
    const r = phrase(`${key}/${s}`, `${s}>2:nsubj ${head}`);
    out += `| ${s} | ${gloss} | ${r.text} | ${how(r.words?.[1])} |\n`;
  }
}
out += `\n## An honorific head given\n\nA head given as the honorific gives itself up where the subject is not honoured, and keeps itself where it is.\n\n| | the phrase | the head |\n|---|---|---|\n`;
for (const [s] of [["aku"], ["kula"], ["panjenengan"], ["panjenenganipun"]] as const) {
  const r = phrase(`given-elev/${s}`, `${s}>2:nsubj tindak`);
  out += `| ${s} tindak | ${r.text} | ${how(r.words?.[1])} |\n`;
}
out += `\n## What the rules refuse\n\n| | |\n|---|---|\n`;
const refused = [
  ["after", "lunga panjenengan>1:nsubj", "A subject after its verb: a subject stands before its head (`at: before`)."],
  ["noun-head", "panjenengan>2:nsubj buku", "A pronoun subject of a noun: the phrase takes a verb or an adjective (`pos`)."],
] as const;
for (const [key, spec, why] of refused) out += `| ${phrase(`refused/${key}`, spec).text} | ${why} |\n`;

out += `
## Heads found by the merge

Most of the course's tokens state no head: core \`findHeads\` finds them by the same merge. A word attaches onto another
by a relation of its part of speech's \`on\` only where the two, merged, are what the sentence writes and the head marks
a value the word decides: its honour. Where more than one head would take a word, the course states it (\`n\`, \`head\`,
\`rel\` on the tokens, #68), as UD attaches it: a subject shared by two verbs to the first (aku ngajak kancaku dolan:
ngajak; dhèwèké maca lan nulis: maca), a pronoun after a noun to that noun as its possessor (buku sampéyan kula
bektakaken: sampéyan to buku, kula to bektakaken), a subject of a clause of its own to that clause's predicate (yèn aku
bisa, aku teka: aku to bisa), a question word before another subject to the verb as its object (sinten sampéyan
takèni). In a cleft (sapa sing ana ing kono?) sing is stated the subject of ana and the merge finds sapa there too,
though UD would make it the root (REVIEW). Each row is a course sentence's tokens.

| sentence | the words | found | unsettled |
|---|---|---|---|
`;
const FOUND = [
  ["s.u03.11", "panjenengan av,*dhahar", "an honorific verb marks its honoured subject"],
  ["s.u03.1", "aku av,*mangan", "a plain subject and its plain verb: the head agrees in honour"],
  ["s.u07.25", "aku av,*ngajak *kanca,ku dolan", "a subject two verbs would take: unsettled until stated"],
  ["s.u09.72", "panjenengan sare", "an honoured subject and its verb"],
  ["frame-obj", "ibu av,*tuku roti kanggo bapak", "a noun's place in the verb's frame (ADR 0186); a preposition's noun has none"],
  ["frame-owner", "*anak,e guru av,*maca buku", "the owner after what is owned is no argument"],
  ["frame-passive", "*roti,e di,*mangan ibu", "a passive: what is eaten its subject, who eats after it"],
  ["frame-command", "*teh,e *ngombe,imp.pass", "a command about the thing done"],
  ["frame-sense", "ibu av,*nulis *layang saben *dina", "two nouns for one slot: the one the verb expects, a letter, and the day none"],
  ["frame-nearest", "*budi av,*mangan banjur *turu", "one subject before two verbs: the nearer one's, the other told as `across`"],
  ["frame-and", "aku av,*ngombe kopi lan *teh", "two objects a conjunction joins: one place, two words, unsettled"],
  ["frame-adjective", "*bapak,ku tuwa", "an adjective's subject before it"],
  ["frame-attribute", "wonten tas ageng", "beside a verb an adjective may describe the noun: there is a big bag"],
  ["frame-for", "ibu av,*nggoreng,ake adhi iwak", "-aké: the object is who it is done for, and the verb's frame says nothing of it"],
] as const;
for (const [id, spec, why] of FOUND) {
  const words = parsePhrase(spec);
  const r = findHeads(lang.value, words, { spellings: false });
  vectors.push({ id: `find-heads/jv/${id}`, op: "find-heads", args: { lang: "jv", words, spellings: false }, expected: r.ok ? { ok: true, value: r.value } : { ok: false, error: r.error }, note: `${id}: ${why}.` });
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

The phrase states no \`drop\` and no \`unmarked\`, so core \`phraseVariants\` makes no variant (above).

| phrase | the variants |
|---|---|
`;
const VARIANTS = [
  ["honoured", "panjenengan>2:nsubj tindak", "an honoured subject stays: tindak alone could be about anyone honoured"],
  ["plain", "aku>2:nsubj lunga", "a plain subject stays: lunga marks nothing"],
  // What the sentence was asked by, last: a demonstrative of another distance it does not rule out.
  ["that", "kuwi tas", "asked by that: kaé too, over there", "That is a bag."],
  ["that-near", "kuwi tas", "asked by that (near you): the distance is decided", "That (near you) is a bag."],
] as const;
for (const [id, spec, why, asked] of VARIANTS as readonly (readonly [string, string, string, string?])[]) {
  const said = asked === undefined ? {} : { said: { lang: "en", text: asked } };
  const words = parsePhrase(spec);
  const r = phraseVariants(lang.value, words, { spellings: false, ...said });
  const shown = r.ok ? r.value.map((x) => ({ dropped: x.dropped, left: x.left, alike: x.alike, words: x.words.map((w) => ({ n: w.n, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-variants/jv/${id}`, op: "phrase-variants", args: { lang: "jv", words, spellings: false, ...said }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${spec}: ${why}.` });
  const made = realisePhrase(lang.value, words, { spellings: false });
  const self = made.ok ? spelled(made.value) : "✗";
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => spelled(x.words)).join("<br>");
  out += `| ${self}: ${why} | ${text} |\n`;
}

out += `
## A noun put in another's place

A composed sentence may put another noun in a noun's place (engine \`putsAt\`). A head's \`frame\` (ADR 0186, REVIEW)
names the classes of meaning (\`semanticClasses\`) each of its slots expects: a noun that has classes and none of these is
marked absurd, never refused (the owner: absurd is fine, ungrammatical is not). A passive has its slots moved (\`alternations\`): its subject is what the active takes as its object.

| phrase | offered | the puts |
|---|---|---|
`;
const PUTS = [
  ["eat", "aku av,*mangan roti", 3, ["lexeme:gedhang", "lexeme:kursi"], "mangan's object expects food"],
  ["sleep", "*kucing,e turu", 1, ["lexeme:bocah", "lexeme:kursi"], "turu's subject expects a person or an animal"],
  ["passive", "*roti,e di,*mangan ibu", 1, ["lexeme:gedhang", "lexeme:guru"], "a passive's subject is the eaten"],
  ["passive-agent", "*roti,e di,*mangan ibu", 3, ["lexeme:kucing", "lexeme:kursi"], "and the eater stands after it"],
  ["command", "*teh,e *ngombe,imp.pass", 1, ["lexeme:kopi", "lexeme:kabar"], "a command about the thing done"],
] as const;
for (const [id, spec, n, offered, why] of PUTS) {
  const given = parsePhrase(spec);
  const heads = findHeads(lang.value, given, { spellings: false });
  const words = given.map((w) => {
    const f = heads.ok ? heads.value.found.find((x) => x.n === w.n) : undefined;
    return f === undefined ? w : { ...w, head: f.head, rel: f.rel };
  });
  const r = putsAt(lang.value, words, n, offered, { spellings: false });
  const shown = r.ok ? r.value.map((x) => ({ lexeme: x.lexeme, ...(x.absurd === true && { absurd: true }), words: x.words.map((w) => ({ n: w.n, added: w.added, removed: w.removed, realisation: { form: w.realisation.form } })) })) : [];
  vectors.push({ id: `phrase-puts/jv/${id}`, op: "phrase-puts", args: { lang: "jv", words, n, lexemes: offered, spellings: false }, expected: r.ok ? { ok: true, value: shown } : { ok: false, error: r.error }, note: `${id}: ${why}.` });
  const text = !r.ok ? `✗ ${r.error.kind}` : r.value.length === 0 ? "none" : r.value.map((x) => `${spelled(x.words)}${x.absurd === true ? " (absurd)" : ""}`).join("<br>");
  out += `| ${id}: ${why} | ${offered.map((o) => `\`${short(o)}\``).join(", ")} | ${text} |\n`;
}

writeNote("jv", "phrases", out);
writeVectors("realise-jv-phrases", {
      $comment:
        "Javanese subjects and the honour their verbs and adjectives mark (merging across words, `marks` with `marksOnly`), heads found by the merge (`find-heads`), and no subject left out (`phrase-variants`); languages/jv/notes/phrases.md, written with these by tools/notes/jv-phrases.ts. Every form is REVIEW.",
      vectors,
    });
console.log(`${String(vectors.length)} vectors`);

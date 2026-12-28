import assert from "node:assert/strict";
import { test } from "node:test";
import { drift, neighbours } from "../../tools/neighbours.ts";

type Entries = Parameters<typeof neighbours>[0]["lexemes"];
const lexicon = (lexemes: readonly object[]): { readonly lexemes: Entries } => ({ lexemes: lexemes as unknown as Entries });
const past = { id: "lexeme:past", realises: { Tense: "Past" }, allomorphs: [{ form: "" }] };

test("a form that reads another lexeme's value is chosen by a neighbour", () => {
  const found = neighbours(lexicon([past, { id: "lexeme:1sg", realises: { Person: "1" }, allomorphs: [{ form: "é", after: { feats: { Tense: "Past" } } }, { form: "o" }] }]));
  assert.deepEqual(found, [{ kind: "allomorph", lexeme: "lexeme:1sg", reads: "-é: Tense=Past" }]);
});

test("so is one that names a lexeme, and a stem a lexeme selects", () => {
  const found = neighbours(lexicon([past, { id: "lexeme:nom", allomorphs: [{ form: "u", after: { notWith: ["lexeme:du"] } }] }, { id: "lexeme:1pl", selects: ["short"], allomorphs: [{ form: "na" }] }]));
  assert.deepEqual(found.map((p) => [p.kind, p.lexeme, p.reads]), [["allomorph", "lexeme:nom", "-u: not with lexeme:du"], ["selects", "lexeme:1pl", "short"]]);
});

test("sound, the base's class, what it stores and its citation form are its own", () => {
  const own = [{ form: "ka", after: { endsIn: "k" } }, { form: "e", after: { class: "strong" } }, { form: "y", after: { own: { Gender: "Fem" } } }, { form: "as", base: { ends: "ar" } }, { form: "g", before: { startsIn: "[aeiou]" } }];
  assert.deepEqual(neighbours(lexicon([past, { id: "lexeme:dat", realises: { Case: "Dat" }, allomorphs: own }])), []);
});

test("a value no other lexeme brings is the base's, and one's own is no neighbour's", () => {
  assert.deepEqual(neighbours(lexicon([{ id: "lexeme:past", realises: { Tense: "Past" }, allomorphs: [{ form: "d", after: { feats: { Tense: "Past", Aspect: "Perf" } } }] }])), []);
});

test("a count may only fall, and a fall is written down", () => {
  const [more, fewer, same] = [{ es: { allomorph: 2 } }, { es: { allomorph: 1 } }, { es: { allomorph: 1 } }];
  assert.match(drift(fewer, more).join("\n"), /es: 2 .* 1 before/u);
  assert.match(drift(more, fewer).join("\n"), /--write/u);
  assert.match(drift({}, fewer).join("\n"), /es: 1 .* 0 before/u);
  assert.deepEqual(drift(fewer, same), []);
});

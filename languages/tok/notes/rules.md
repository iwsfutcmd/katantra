# Rules in a lexicon: Toki Pona (tok), as built (2026-11-25)

Toki Pona does not inflect (language.yaml `dimensions: {}`): no word changes its shape, and no token chooses a
feature value. So tok gets stage 1 of Nabu's docs/rules-design.md and the token check, and no realisation rules.

- **Forms.** Every lexeme (126) has a `form`: the word as sitelen Lasina spells it, a name with its capital
  (`Kanata`, `Sonja`). The notation (languages/tok/language.yaml) has sets and no vowel signs: Toki Pona's vowels
  are letters, and a notation's vowel signs are marks (apc's harakat), so the schema no longer requires them.
- **Spelling.** tok-Latn/standard states `spell: {from: lexical, rules: []}`: the form as it is (the schema now
  allows a statement with no rules). tok-Qaap/sitelen-pona states none. A logograph writes a word, not a sound or a
  letter: each lexeme's logograph (and each name's cartouche) is a fact of the lexeme, already pinned in `spelled`,
  and the compiler's transliteration check (`transliterate: {via: sitelen-pona}`, nabu.sitelen_pona) already ties
  every sitelen pona sentence to its Latin. A statement mapping each form to its logograph would restate the
  profile's `logographs` normalization table a third time. The profile's normalization would let a `rules: []`
  statement compare equal (typed Latin becomes logographs), but that would claim the orthography writes Latin.
- **The token check** now runs for a language with a notation and no rules (Nabu's pipeline/src/nabu/forms.py
  `check_tokens`, Nabu's compiler/build.py `_token_forms`): each token stands in its citation cell and is its lexeme's
  form. 5,330 tokens (both orthographies), all given; the 2,665 in sitelen Lasina compared letter for letter, those
  in sitelen pona trivially (no statement). 126 forms checked against their lemmas (`form.projection`), none off.
  A wrong form is caught (`form.unaccounted` on every token of the lexeme): Nabu's pipeline/tests/test_courses.py
  `test_a_language_with_a_notation_and_no_rules_has_every_token_checked`.
- **Paradigms:** none (no rule says anything of a cell). The bundle is byte for byte what it was.
- **Vectors:** vectors/spell-tok.json (4: a word, a name, a capital at a sentence's start, a word a letter
  apart), vectors/realise-tok.json (3: the citation cell, a name, a cell with a value: no rule).
- **For the owner:** nothing to rule on. If sitelen pona should have a statement after all (so the paradigm of a
  future inflecting rule, or a word card, could be spelled in logographs from the form), it is one `map` rule over
  the logographs table and one rule per name.
- **Merges** (ADR 0158, 0159; 2026-12-01): language.yaml states `requires: {}`, no category requiring anything, so tok
  is read as the languages that merge are (lexemes the only parts; a node introduces no feature value). No lexeme
  says what it merges onto (`on`): no token of the course writes more than one lexeme (e, li, pi are words of their
  own). The token check gives the same 5,330 tokens, and the bundle is byte for byte what it was (71346218…). The
  vector `realise/tok/no-rule` now asks its cell strictly, as a paradigm does: in a language that merges, a cell no
  lexeme brings, asked loosely, is taken as values chosen on the base (as an unconverted token's) and gives jan. REVIEW.

## wile takes an object (2026-12-28, Nabu #715)

*wile*'s frame has `obj` after e (mi wile e kon), as *open*'s has. Nouns get no `phrase` role: tried, a role made the frames
find fewer heads (263 forms to 254 or fewer), so someone addressed, a noun after pi and a time before la are stated on tokens
alone, and nothing is composed from those lines. REVIEW.

## What an adjective makes sense of (2026-12-30, #8)

An adjective's frame names the classes of noun it is said of, beside its noun or after *li* (notes/adjectives.md). A noun of
none of them makes a sentence marked absurd. What stands before *li* is its subject (*suno li seli*, *linja lawa ona li
walo*), unless the adjective describes a noun: the one beside it (*kili loje li suwi*: the fruit is what is sweet), past
another adjective (*waso lili jelo*), or, for all the words show, one beside a verb (*mama meli mi li pali e moku suwi*,
where the food is sweet and the mother works). *Pimeja* takes time: *tenpo pimeja*, the night. The classes are the ones uz,
jv, apc, mnc and chg have for the same meanings, and each was held to every line of Nabu's course: none is marked absurd.
Adjectives said of nearly anything (good, new, big) have no frame. REVIEW.

## Whose it is (2026-12-31, #58)

*mi*, *sina* or *ona* right after a noun says whose it is (*tomo mi*, `nmod`), so it is not the subject of what follows *li*
(*soweli mi li lape*: the animal sleeps). It is read by place alone. Where a sentence ends in a noun and the next begins with
its subject (*o open e lupa! mi wile e kon*), the words show no break, so that subject is stated on its token. REVIEW.

# Rules in a lexicon: Classical Chinese (lzh), as built (2026-11-25)

Classical Chinese does not inflect (language.yaml `dimensions: {}`): a word never changes its characters, and no
token chooses a feature value. So lzh gets stage 1 of Nabu's docs/rules-design.md and the token check, and no realisation
rules, as tok does (languages/tok/notes/rules.md).

- **Forms.** Every lexeme has a `form`: the word in its characters, as lzh-Hant/standard spells it (學, 君子).
  Lexemes spelled alike keep their suffixed ids (之, 之.de) and share a form. The notation has one set (H, the CJK
  Unified Ideographs and Extension A) and no vowel signs.
- **Spelling.** lzh-Hant/standard states `spell: {from: lexical, rules: []}`: the form as it is.
- **Readings** (Pinyin, Jyutping, Baxter's Middle Chinese: the three ruby layers, ADR 0138) stay pinned on tokens
  and lexemes. They are no orthography and no form spells them: a reading of a character is lexical (見 jiàn /
  xiàn), and the compiler already checks that the layers line up per character.
- **The token check:** 1,954 tokens, all given; 227 forms checked against their lemmas, none off.
- **Paradigms:** none. The bundle is byte for byte what it was.
- **Vectors:** vectors/spell-lzh.json (3: one character, two, another character), vectors/realise-lzh.json
  (2: the citation cell, a homograph).
- **For the owner:** nothing to rule on.
- **Merges** (ADR 0158, 0159; 2026-12-01): language.yaml states `requires: {}`, no category requiring anything, so lzh
  is read as the languages that merge are (lexemes the only parts; a node introduces no feature value). No lexeme
  says what it merges onto (`on`): no token of the course writes more than one lexeme. The token check gives the same
  1,954 tokens, and the bundle is byte for byte what it was (eec6b4a4…). REVIEW.

## How far a demonstrative points (2026-12-27, Nabu #601)

UD's `Deixis` says it: 此, 斯 and 茲 are near, 彼 and 夫 far; 是 says no distance and states none (Pulleyblank 1995, p. 85). REVIEW.

## 其 is an owner (2026-12-28, Nabu #715)

其 has a phrase role of its own, `nmod:poss` before a noun (其盾) or before a word that 者 makes a noun of (其善者), so no head
is found for it as a subject: 其盾堅 had been read as "it is hard". Nabu's course states it on the token where the rules cannot
place it. The rest is stated there too: a pronoun object between a negative and its verb (王不我知), the one 使 or 有 shares
with a second verb (their object), and a count after its noun (子一人, `nmod`). REVIEW.

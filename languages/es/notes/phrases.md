# es phrases: agreement across words (generated)
Written by tools/notes/es-phrases.ts from languages/es: never by hand.
Merging across words: each phrase is its words joined by their relations (a token's `head` and `rel`). One merge: a word
merges onto its head's phrase as a lexeme merges onto its word, by its part of speech's `on` in language.yaml's
`phrase`. Every ruling here is REVIEW (drafted 2026-12-18, #48, for a native reviewer).

- A subject (`nsubj`) has its person and number marked on its verb (`marks`): the verb takes them, in place of the
  person ending it was given. A noun or a name heads a third person's phrase (`realises: {Person: '3'}`); usted and
  ustedes are third person by their own values. A subject stands before or after its verb (¿Qué tú quieres?), so its
  side is not stated. In a copular sentence the subject depends on the copula (ser, estar), whose ending says its
  person, where UD would hang it on the predicate: a departure, as fa's and bar's.
- A pronoun subject may be left out (`drop`): the ending says who is meant. Never one with words of its own (yo mismo),
  and never a clitic (me, nos, se: `obj`) or a pronoun after comparative como (`obl`), which the source
  states on their tokens.
- A reflexive verb's own pronoun (`expl:pv`: me levanto, te levantas, se levanta) is one word written as four lexemes,
  me, te, nos and se (`among`): the one whose person and number its subject has, or, with the subject left out, the one
  the verb's ending says. Its verb's `frame` has a slot for it, by which the merge finds it with no head stated (#13).
- A determiner (`det`, before its noun) and an adjective (`amod`, either side) take the noun's gender and number
  (`agrees`). A predicative adjective (la casa es blanca) takes the subject's (below).

To try one, open Nabu's phrase explorer in debug mode (the course's Data pages link it), or write the phrase in this page's
shorthand into its address: `#/es/es-Latn/standard/phrases/w=yo>2:nsubj *hablar,pres.1sg` (words apart by spaces, each
its lexemes apart by commas, the base marked *, then `>head:rel`).

## Set phrases, names, como

| | the phrase |
|---|---|
| a set phrase's words need only what the phrase does: favor states no number (#13) | <bdi lang="es-Latn-CU">agua por favor</bdi> |
| mucho gusto, a formula (#13) | <bdi lang="es-Latn-CU">mucho gusto</bdi> |
| a name that is plural (#13) | <bdi lang="es-Latn-CU">los Industriales</bdi> |
| como before what is compared, as a preposition (#13) | <bdi lang="es-Latn-CU">canta como él</bdi> |
| someone addressed by what someone dear is called (#13) | <bdi lang="es-Latn-CU">cantas mi vida</bdi> |
| someone called by name (nabu#715) (#13) | <bdi lang="es-Latn-CU">Daniel cantas</bdi> |
| one noun said of another, by a preposition (nabu#715) (#13) | <bdi lang="es-Latn-CU">una casa con patio</bdi> |
| a reflexive pronoun of another person is no reflexive (#13) | ✗ twice Person (te, levantarse) |
| al before a feminine noun that takes el (#13) | <bdi lang="es-Latn-CU">al alma</bdi> |
| and del (#13) | <bdi lang="es-Latn-CU">del alma</bdi> |
| its adjective is feminine (#13) | <bdi lang="es-Latn-CU">del alma cubana</bdi> |
| never before another feminine noun (#13) | ✗ twice Gender (al, casa) |
| nor before its plural (#13) | ✗ twice Number (al, agua) |
| nor with a word between (#13) | ✗ twice Gender (del, alma) |

## hablo, hablas, habla: a regular verb (hablar, to speak)

| subject | | the phrase | the verb |
|---|---|---|---|
| yo | I | <bdi lang="es-Latn-CU">yo hablo</bdi> | **hablar** + pres.1sg |
| tú | you (one, familiar) | <bdi lang="es-Latn-CU">tú hablas</bdi> | **hablar** + pres + 2sg (in place of pres.1sg) |
| usted | you (one, polite) | <bdi lang="es-Latn-CU">usted habla</bdi> | **hablar** + pres + 3sg (in place of pres.1sg) |
| él | he | <bdi lang="es-Latn-CU">él habla</bdi> | **hablar** + pres + 3sg (in place of pres.1sg) |
| ella | she | <bdi lang="es-Latn-CU">ella habla</bdi> | **hablar** + pres + 3sg (in place of pres.1sg) |
| nosotros | we | <bdi lang="es-Latn-CU">nosotros hablamos</bdi> | **hablar** + pres + 1pl (in place of pres.1sg) |
| ustedes | you (several) | <bdi lang="es-Latn-CU">ustedes hablan</bdi> | **hablar** + pres + 3pl (in place of pres.1sg) |
| ellos | they | <bdi lang="es-Latn-CU">ellos hablan</bdi> | **hablar** + pres + 3pl (in place of pres.1sg) |
| el niño | the boy | <bdi lang="es-Latn-CU">el niño habla</bdi> | **hablar** + pres + 3sg (in place of pres.1sg) |
| los niños | the children | <bdi lang="es-Latn-CU">los niños hablan</bdi> | **hablar** + pres + 3pl (in place of pres.1sg) |
| Marisol | Marisol | <bdi lang="es-Latn-CU">Marisol habla</bdi> | **hablar** + pres + 3sg (in place of pres.1sg) |

## soy, eres, es: ser (to be)

| subject | | the phrase | the verb |
|---|---|---|---|
| yo | I | <bdi lang="es-Latn-CU">yo soy</bdi> | **ser** + pres.1sg |
| tú | you (one, familiar) | <bdi lang="es-Latn-CU">tú eres</bdi> | **ser** + pres + 2sg (in place of pres.1sg) |
| usted | you (one, polite) | <bdi lang="es-Latn-CU">usted es</bdi> | **ser** + pres + 3sg (in place of pres.1sg) |
| él | he | <bdi lang="es-Latn-CU">él es</bdi> | **ser** + pres + 3sg (in place of pres.1sg) |
| ella | she | <bdi lang="es-Latn-CU">ella es</bdi> | **ser** + pres + 3sg (in place of pres.1sg) |
| nosotros | we | <bdi lang="es-Latn-CU">nosotros somos</bdi> | **ser** + pres + 1pl (in place of pres.1sg) |
| ustedes | you (several) | <bdi lang="es-Latn-CU">ustedes son</bdi> | **ser** + pres + 3pl (in place of pres.1sg) |
| ellos | they | <bdi lang="es-Latn-CU">ellos son</bdi> | **ser** + pres + 3pl (in place of pres.1sg) |
| el niño | the boy | <bdi lang="es-Latn-CU">el niño es</bdi> | **ser** + pres + 3sg (in place of pres.1sg) |
| los niños | the children | <bdi lang="es-Latn-CU">los niños son</bdi> | **ser** + pres + 3pl (in place of pres.1sg) |
| Marisol | Marisol | <bdi lang="es-Latn-CU">Marisol es</bdi> | **ser** + pres + 3sg (in place of pres.1sg) |

## tengo, tienes, tiene: tener (to have)

| subject | | the phrase | the verb |
|---|---|---|---|
| yo | I | <bdi lang="es-Latn-CU">yo tengo</bdi> | **tener** + pres.1sg |
| tú | you (one, familiar) | <bdi lang="es-Latn-CU">tú tienes</bdi> | **tener** + pres + 2sg (in place of pres.1sg) |
| usted | you (one, polite) | <bdi lang="es-Latn-CU">usted tiene</bdi> | **tener** + pres + 3sg (in place of pres.1sg) |
| él | he | <bdi lang="es-Latn-CU">él tiene</bdi> | **tener** + pres + 3sg (in place of pres.1sg) |
| ella | she | <bdi lang="es-Latn-CU">ella tiene</bdi> | **tener** + pres + 3sg (in place of pres.1sg) |
| nosotros | we | <bdi lang="es-Latn-CU">nosotros tenemos</bdi> | **tener** + pres + 1pl (in place of pres.1sg) |
| ustedes | you (several) | <bdi lang="es-Latn-CU">ustedes tienen</bdi> | **tener** + pres + 3pl (in place of pres.1sg) |
| ellos | they | <bdi lang="es-Latn-CU">ellos tienen</bdi> | **tener** + pres + 3pl (in place of pres.1sg) |
| el niño | the boy | <bdi lang="es-Latn-CU">el niño tiene</bdi> | **tener** + pres + 3sg (in place of pres.1sg) |
| los niños | the children | <bdi lang="es-Latn-CU">los niños tienen</bdi> | **tener** + pres + 3pl (in place of pres.1sg) |
| Marisol | Marisol | <bdi lang="es-Latn-CU">Marisol tiene</bdi> | **tener** + pres + 3sg (in place of pres.1sg) |

## hablé, hablaste, habló: hablar's preterite

| subject | | the phrase | the verb |
|---|---|---|---|
| yo | I | <bdi lang="es-Latn-CU">yo hablé</bdi> | **hablar** + pret.1sg |
| tú | you (one, familiar) | <bdi lang="es-Latn-CU">tú hablaste</bdi> | **hablar** + pret.2sg (in place of pret.1sg) |
| usted | you (one, polite) | <bdi lang="es-Latn-CU">usted habló</bdi> | **hablar** + pret.3sg (in place of pret.1sg) |
| él | he | <bdi lang="es-Latn-CU">él habló</bdi> | **hablar** + pret.3sg (in place of pret.1sg) |
| ella | she | <bdi lang="es-Latn-CU">ella habló</bdi> | **hablar** + pret.3sg (in place of pret.1sg) |
| nosotros | we | <bdi lang="es-Latn-CU">nosotros hablamos</bdi> | **hablar** + pret.1pl (in place of pret.1sg) |
| ustedes | you (several) | <bdi lang="es-Latn-CU">ustedes hablaron</bdi> | **hablar** + pret.3pl (in place of pret.1sg) |
| ellos | they | <bdi lang="es-Latn-CU">ellos hablaron</bdi> | **hablar** + pret.3pl (in place of pret.1sg) |
| el niño | the boy | <bdi lang="es-Latn-CU">el niño habló</bdi> | **hablar** + pret.3sg (in place of pret.1sg) |
| los niños | the children | <bdi lang="es-Latn-CU">los niños hablaron</bdi> | **hablar** + pret.3pl (in place of pret.1sg) |
| Marisol | Marisol | <bdi lang="es-Latn-CU">Marisol habló</bdi> | **hablar** + pret.3sg (in place of pret.1sg) |

## The noun phrase: the determiner and the adjective take the noun's values

Each is given bare: the merge finds its gender and number.

| noun | the phrase | the determiner | the adjective |
|---|---|---|---|
| libro, book (masculine), el | <bdi lang="es-Latn-CU">el libro nuevo</bdi> | **el** + masc + sg | **nuevo** + masc + sg |
| libro, book (masculine), un | <bdi lang="es-Latn-CU">un libro nuevo</bdi> | **un** + masc + sg | **nuevo** + masc + sg |
| libro, book (masculine), este | <bdi lang="es-Latn-CU">este libro nuevo</bdi> | **este** + masc + sg | **nuevo** + masc + sg |
| libro, book (masculine), mi | <bdi lang="es-Latn-CU">mi libro nuevo</bdi> | **mi** + masc + sg | **nuevo** + masc + sg |
| casa, house (feminine), el | <bdi lang="es-Latn-CU">la casa nueva</bdi> | **el** + fem + sg | **nuevo** + fem + sg |
| casa, house (feminine), un | <bdi lang="es-Latn-CU">una casa nueva</bdi> | **un** + fem + sg | **nuevo** + fem + sg |
| casa, house (feminine), este | <bdi lang="es-Latn-CU">esta casa nueva</bdi> | **este** + fem + sg | **nuevo** + fem + sg |
| casa, house (feminine), mi | <bdi lang="es-Latn-CU">mi casa nueva</bdi> | **mi** + fem + sg | **nuevo** + fem + sg |
| libros, books, el | <bdi lang="es-Latn-CU">los libros nuevos</bdi> | **el** + masc + pl | **nuevo** + masc + pl |
| libros, books, un | <bdi lang="es-Latn-CU">unos libros nuevos</bdi> | **un** + masc + pl | **nuevo** + masc + pl |
| libros, books, este | <bdi lang="es-Latn-CU">estos libros nuevos</bdi> | **este** + masc + pl | **nuevo** + masc + pl |
| libros, books, mi | <bdi lang="es-Latn-CU">mis libros nuevos</bdi> | **mi** + masc + pl | **nuevo** + masc + pl |
| casas, houses, el | <bdi lang="es-Latn-CU">las casas nuevas</bdi> | **el** + fem + pl | **nuevo** + fem + pl |
| casas, houses, un | <bdi lang="es-Latn-CU">unas casas nuevas</bdi> | **un** + fem + pl | **nuevo** + fem + pl |
| casas, houses, este | <bdi lang="es-Latn-CU">estas casas nuevas</bdi> | **este** + fem + pl | **nuevo** + fem + pl |
| casas, houses, mi | <bdi lang="es-Latn-CU">mis casas nuevas</bdi> | **mi** + fem + pl | **nuevo** + fem + pl |

## Said of the subject

A noun or an adjective said of the subject after ser or estar is stated on its token (`xcomp` of the copula) and takes
the number the copula marks (`agrees: [Number]`), unless it is a group noun (semantic class `group`, `notSemantic` on the agreeing host;
the owner on #453). An adjective, and a noun that names someone by sex (class `sexed`), takes its subject's gender too
(`controller: nsubj`), where the subject has one: yo, tú, usted and ustedes have none, and it keeps its own (#12; the owner,
2026-12-26). REVIEW.

| | |
|---|---|
| an adjective in its subject's number | <bdi lang="es-Latn-CU">nosotros somos cubanos</bdi> |
| a noun in its subject's number | <bdi lang="es-Latn-CU">nosotros somos hermanos</bdi> |
| a group noun keeps its own number | <bdi lang="es-Latn-CU">nosotros somos familia</bdi> |
| an adjective in its subject's gender | <bdi lang="es-Latn-CU">ella es cubana</bdi> |
| and its number | <bdi lang="es-Latn-CU">nosotras somos cubanas</bdi> |
| yo has no gender: the adjective keeps its own | <bdi lang="es-Latn-CU">yo soy cubana</bdi> |
| a noun that names someone by sex (class `sexed`) | <bdi lang="es-Latn-CU">ella es mi hermana</bdi> |
| any other noun keeps its own gender | <bdi lang="es-Latn-CU">él es una molestia</bdi> |
| said of a noun | <bdi lang="es-Latn-CU">la casa es blanca</bdi> |
| an infinitive's subject is that of what it belongs to (#13) | <bdi lang="es-Latn-CU">yo estoy orgullosa de ser tu abuela</bdi> |
| or what the verb says, the subject left out (#13) | <bdi lang="es-Latn-CU">queremos ser amigos</bdi> |
| beside a whole verb (`advcl`; #13) | <bdi lang="es-Latn-CU">ustedes comen juntos</bdi> |
| and beside an infinitive (#13) | <bdi lang="es-Latn-CU">podemos hablar juntos</bdi> |
| a noun beside a whole verb: yo has no gender (#13) | <bdi lang="es-Latn-CU">de niña yo vivía</bdi> |
| abuela has one (#13) | <bdi lang="es-Latn-CU">vivía abuela de niña</bdi> |
| refused: niña said of él (nabu#586) | ✗ twice Gender (fem, vivir) |
| refused: one friend said of us (#13) | ✗ twice Number (sg, ser) |
| refused: juntos of one (class `mutual`; #13) | ✗ attach junto |
| refused: a feminine adjective said of él (#12) | ✗ twice Gender (fem, ser) |
| refused: abuela said of él | ✗ twice Gender (abuela, ser) |
| refused: a singular adjective said of a plural subject | ✗ twice Number (sg, ser) |

## Prepositions

A preposition (`case`) stands before its noun, name, pronoun or numeral and any determiner of it. It gives and takes
nothing: a noun shows no case (#560). A line with one is a phrase as any other: its subject may be left out or swapped,
and another noun may stand in the preposition's place for it. The source states every one. REVIEW.

| | the phrase |
|---|---|
| before a noun and its article | <bdi lang="es-Latn-CU">en la casa</bdi> |
| before a name | <bdi lang="es-Latn-CU">de Cuba</bdi> |
| before a pronoun | <bdi lang="es-Latn-CU">con él</bdi> |
| al, a word of its own, holds the article | <bdi lang="es-Latn-CU">al parque</bdi> |
| refused: al before a feminine noun (`fits`) | ✗ twice Gender (al, casa) |
| refused: after its noun | ✗ attach en (at before) |
| refused: a place is not addressed (`vocative`, nabu#715) | ✗ attach cuba |
| refused: a street is not addressed (`vocative`, nabu#586) | ✗ attach calle |

## What the rules refuse

| | |
|---|---|
| ✗ twice Gender (fem, libro) | A feminine article before a masculine noun: the article takes its noun's gender. |
| ✗ twice Number (sg, libro) | A singular article before a plural noun. |
| ✗ twice Gender (masc, casa) | A masculine adjective after a feminine noun. |
| ✗ twice Person (1, 2) | Two subjects marking two persons on one verb: the person is marked twice. |

## Heads found by the merge

A course's tokens may state no head: core `findHeads` finds them by the same merge. A word attaches onto another by a
relation of its part of speech's `on` only where the two, merged, are what the sentence writes and the head marks a value
the word decides: its person and number, never one its part of speech brings of itself (a noun's third person). So a
pronoun subject is found; a determiner or an adjective is not (agreement proves no head), and a sentence that needs one
states it. A word two verbs would take is the subject of its own clause's (language.yaml `clause`: what pero or a
subordinator ends), and the search tells the other (`across`, #472): a subject two verbs share is never swapped. An
object marks nothing on its verb, so it is stated where it would pass for a subject (*tenía un patio grande*). Each row is
a course sentence's tokens.

| sentence | the words | found | unsettled |
|---|---|---|---|
| s.cf01.8: a pronoun before its verb | <bdi lang="es-Latn-CU">él es cubano</bdi> | 1 → 2 nsubj |  |
| s.u18.13: a pronoun with a preposition is no subject (#560) | <bdi lang="es-Latn-CU">va con él</bdi> | none |  |
| s.u19.29: a subject of two verbs, one of which does not say its person: neither (#560) | <bdi lang="es-Latn-CU">yo iría trabajo</bdi> | none | 1: 2 nsubj or 3 nsubj |
| s.cf05.10: a pronoun after its verb, in a Cuban question | <bdi lang="es-Latn-CU">qué tú sabes</bdi> | 2 → 3 nsubj |  |
| s.u10.49: a subject two verbs could take: its own clause's (#472) | <bdi lang="es-Latn-CU">yo quiero ir pero no puedo</bdi> | 1 → 2 nsubj |  |
| s.cf08.33: que begins a clause with a subject of its own (#472) | <bdi lang="es-Latn-CU">él sabe que ella está aquí</bdi> | 1 → 2 nsubj, 4 → 5 nsubj |  |
| s.cf07.22: a reflexive verb's pronoun is its verb's (`frame`, #13) | <bdi lang="es-Latn-CU">él se llama Pepe</bdi> | 1 → 3 nsubj, 2 → 3 expl:pv |  |
| s.u07.6: each under the nearest such verb (#13) | <bdi lang="es-Latn-CU">me levanto me baño y desayuno</bdi> | 1 → 2 expl:pv, 3 → 4 expl:pv |  |
| s.u22.9: the second te is ver's object, no pronoun of congelarse (#13) | <bdi lang="es-Latn-CU">te congelaste no te veo</bdi> | 1 → 2 expl:pv |  |
| s.u23.4: each its own (#13) | `camarón que se *dormirse,pres,3sg se lo *llevarse,pres,3sg` | 3 → 4 expl:pv, 5 → 7 expl:pv |  |
| me-duele: no reflexive verb: none (#13) | <bdi lang="es-Latn-CU">me duele</bdi> | none |  |
| frame-obj: the subject before, the object after: Lili ve la foto | <bdi lang="es-Latn-CU">Lili ve la foto</bdi> | 1 → 2 nsubj, 4 → 2 obj |  |
| no-subject: hay's frame has no subject, so what there was is its object, though había says no person | <bdi lang="es-Latn-CU">no había luz</bdi> | 3 → 2 obj |  |
| frame-person: a person's name is an object with a | <bdi lang="es-Latn-CU">yo veo a Lili</bdi> | 1 → 2 nsubj, 4 → 2 obj |  |
| frame-title: a name after a noun stands under its preposition too | <bdi lang="es-Latn-CU">yo voy con doña Ofelia</bdi> | 1 → 2 nsubj |  |
| frame-list: so does a list | <bdi lang="es-Latn-CU">yo hago sofrito con ajo y cebolla</bdi> | 1 → 2 nsubj, 3 → 2 obj |  |

## An adjective its article refuses

Between an article or a preposition and its noun an adjective can only be the noun's, and core `disagreements` names one
those two refuse. A noun there may be another's.

| the words | refused |
|---|---|
| la buen casa: a masculine adjective | word 2, amod of 3 |
| la buena casa | none |
| el fin de semana: el is fin's | none |

## Left out

What the prompt does not decide, the learner may choose (ADR 0085): the phrase says what a sentence may leave out (core
`phraseVariants`, language.yaml `drop`), and the one merge makes each variant. Spanish is a null-subject language: a
pronoun subject may be left out wherever its verb's ending says the person (hablo, hablamos), and the course's Cuban
forms keep it more than most (¿Qué tú quieres?). A noun subject stays. A pronoun with words of its own (yo mismo) stays,
in every language (core). The course keeps writing the pronoun where it writes it; Nabu's `nabu variants ../courses/es --write`
adds the variants to the accept sets.

| phrase | the variants |
|---|---|
| <bdi lang="es-Latn-CU">yo hablo</bdi>: yo before its verb: left out | <bdi lang="es-Latn-CU">hablo</bdi> |
| <bdi lang="es-Latn-CU">qué quieres tú</bdi>: tú after its verb: left out | <bdi lang="es-Latn-CU">qué quieres</bdi> |
| <bdi lang="es-Latn-CU">ella es</bdi>: ella: left out | <bdi lang="es-Latn-CU">es</bdi> |
| <bdi lang="es-Latn-CU">el niño habla</bdi>: a noun subject: stays | none |
| <bdi lang="es-Latn-CU">yo vivo en la casa</bdi>: a line with a preposition: yo left out (#560) | <bdi lang="es-Latn-CU">vivo en la casa</bdi> |
| <bdi lang="es-Latn-CU">yo iría</bdi>: yo beside a verb that does not say its person: stays (#560) | none |
| <bdi lang="es-Latn-CU">y ella vive</bdi>: y ella, set against an earlier subject: stays (#560) | none |
| <bdi lang="es-Latn-CU">yo mismo hice</bdi>: yo with mismo of its own: stays | none |
| <bdi lang="es-Latn-CU">él sabe que ella está aquí</bdi>: ella stays: él would be taken for the one who is here (#472); él may go | <bdi lang="es-Latn-CU">sabe que ella está aquí</bdi> |
| <bdi lang="es-Latn-CU">yo quiero ir pero yo puedo</bdi>: the same person twice: either yo may go (#472) | <bdi lang="es-Latn-CU">yo quiero ir pero puedo</bdi><br><bdi lang="es-Latn-CU">quiero ir pero yo puedo</bdi><br><bdi lang="es-Latn-CU">quiero ir pero puedo</bdi> |
| <bdi lang="es-Latn-CU">yo me levanto</bdi>: a reflexive verb: yo goes, me stays (#13) | <bdi lang="es-Latn-CU">me levanto</bdi> |

## Swapped

Sentences composed by the rules (ADR 0171, core `swapsAt`): a subject put in another's place, its verb made again by
the one merge. Only a pronoun differing in what the verb marks (person, number) stands in; never a clitic (me, te, nos,
se: a lexeme that merges onto a verb, `on`), though nos stores the values nosotros does. What agrees with what changed
is made again (#318): a noun or an adjective said of the subject (`xcomp` of ser or estar, stated on its token) takes
its new number, and its article or possessive with it, but a group noun (class `group`: familia, gente, pueblo, club)
keeps its own (the owner on #453, 2026-12-20). So with its gender, where the new subject has one (yo soy cubana, él es
cubano), and él and ella stand in each other's place where the predicate says which (#12).
No one is made their own relation (#17): `mi` or `nuestro` on what is said of the subject bars yo and nosotros, `tu` bars tú
(él es mi hermano, never yo soy mi hermano). REVIEW.
A value a token chose is kept only where the new lexeme `chooses` it too (#478): *nosotros* with Number=Plur gives *yo soy*.

| phrase | swapped |
|---|---|
| <bdi lang="es-Latn-CU">yo volví</bdi>: yo before its verb | <bdi lang="es-Latn-CU">ella volvió</bdi><br><bdi lang="es-Latn-CU">ellas volvieron</bdi><br><bdi lang="es-Latn-CU">ellos volvieron</bdi><br><bdi lang="es-Latn-CU">nosotras volvimos</bdi><br><bdi lang="es-Latn-CU">nosotros volvimos</bdi><br><bdi lang="es-Latn-CU">tú volviste</bdi><br><bdi lang="es-Latn-CU">usted volvió</bdi><br><bdi lang="es-Latn-CU">ustedes volvieron</bdi><br><bdi lang="es-Latn-CU">él volvió</bdi> |
| <bdi lang="es-Latn-CU">nosotros hablamos</bdi>: nosotros: never nos | <bdi lang="es-Latn-CU">ella habla</bdi><br><bdi lang="es-Latn-CU">ellas hablan</bdi><br><bdi lang="es-Latn-CU">ellos hablan</bdi><br><bdi lang="es-Latn-CU">tú hablas</bdi><br><bdi lang="es-Latn-CU">usted habla</bdi><br><bdi lang="es-Latn-CU">ustedes hablan</bdi><br><bdi lang="es-Latn-CU">yo hablo</bdi><br><bdi lang="es-Latn-CU">él habla</bdi> |
| <bdi lang="es-Latn-CU">yo vivo en la casa</bdi>: a line with a preposition (#560) | <bdi lang="es-Latn-CU">ella vive en la casa</bdi><br><bdi lang="es-Latn-CU">ellas viven en la casa</bdi><br><bdi lang="es-Latn-CU">ellos viven en la casa</bdi><br><bdi lang="es-Latn-CU">nosotras vivimos en la casa</bdi><br><bdi lang="es-Latn-CU">nosotros vivimos en la casa</bdi><br><bdi lang="es-Latn-CU">tú vives en la casa</bdi><br><bdi lang="es-Latn-CU">usted vive en la casa</bdi><br><bdi lang="es-Latn-CU">ustedes viven en la casa</bdi><br><bdi lang="es-Latn-CU">él vive en la casa</bdi> |
| <bdi lang="es-Latn-CU">yo iría</bdi>: the conditional: a verb that says one person, not which (#560) | <bdi lang="es-Latn-CU">ella iría</bdi><br><bdi lang="es-Latn-CU">ellas irían</bdi><br><bdi lang="es-Latn-CU">ellos irían</bdi><br><bdi lang="es-Latn-CU">nosotras iríamos</bdi><br><bdi lang="es-Latn-CU">nosotros iríamos</bdi><br><bdi lang="es-Latn-CU">tú irías</bdi><br><bdi lang="es-Latn-CU">usted iría</bdi><br><bdi lang="es-Latn-CU">ustedes irían</bdi><br><bdi lang="es-Latn-CU">él iría</bdi> |
| <bdi lang="es-Latn-CU">yo soy cubano</bdi>: an adjective said of the subject takes its number | <bdi lang="es-Latn-CU">ella es cubana</bdi><br><bdi lang="es-Latn-CU">ellas son cubanas</bdi><br><bdi lang="es-Latn-CU">ellos son cubanos</bdi><br><bdi lang="es-Latn-CU">nosotras somos cubanas</bdi><br><bdi lang="es-Latn-CU">nosotros somos cubanos</bdi><br><bdi lang="es-Latn-CU">tú eres cubano</bdi><br><bdi lang="es-Latn-CU">usted es cubano</bdi><br><bdi lang="es-Latn-CU">ustedes son cubanos</bdi><br><bdi lang="es-Latn-CU">él es cubano</bdi> |
| <bdi lang="es-Latn-CU">yo soy cubana</bdi>: and its gender, where the new subject has one (#12) | <bdi lang="es-Latn-CU">ella es cubana</bdi><br><bdi lang="es-Latn-CU">ellas son cubanas</bdi><br><bdi lang="es-Latn-CU">ellos son cubanos</bdi><br><bdi lang="es-Latn-CU">nosotras somos cubanas</bdi><br><bdi lang="es-Latn-CU">nosotros somos cubanos</bdi><br><bdi lang="es-Latn-CU">tú eres cubana</bdi><br><bdi lang="es-Latn-CU">usted es cubana</bdi><br><bdi lang="es-Latn-CU">ustedes son cubanas</bdi><br><bdi lang="es-Latn-CU">él es cubano</bdi> |
| <bdi lang="es-Latn-CU">él es cubano</bdi>: él and ella, where the predicate says which | <bdi lang="es-Latn-CU">ella es cubana</bdi><br><bdi lang="es-Latn-CU">ellas son cubanas</bdi><br><bdi lang="es-Latn-CU">ellos son cubanos</bdi><br><bdi lang="es-Latn-CU">nosotras somos cubanas</bdi><br><bdi lang="es-Latn-CU">nosotros somos cubanos</bdi><br><bdi lang="es-Latn-CU">tú eres cubano</bdi><br><bdi lang="es-Latn-CU">ustedes son cubanos</bdi><br><bdi lang="es-Latn-CU">yo soy cubano</bdi> |
| <bdi lang="es-Latn-CU">él habla</bdi>: never ella for él where nothing else is written otherwise | <bdi lang="es-Latn-CU">ellas hablan</bdi><br><bdi lang="es-Latn-CU">ellos hablan</bdi><br><bdi lang="es-Latn-CU">nosotras hablamos</bdi><br><bdi lang="es-Latn-CU">nosotros hablamos</bdi><br><bdi lang="es-Latn-CU">tú hablas</bdi><br><bdi lang="es-Latn-CU">ustedes hablan</bdi><br><bdi lang="es-Latn-CU">yo hablo</bdi> |
| <bdi lang="es-Latn-CU">ella es mi abuela</bdi>: a noun of one gender: no subject of the other | <bdi lang="es-Latn-CU">ellas son mis abuelas</bdi><br><bdi lang="es-Latn-CU">tú eres mi abuela</bdi><br><bdi lang="es-Latn-CU">ustedes son mis abuelas</bdi> |
| <bdi lang="es-Latn-CU">yo soy mi hermano</bdi>: a noun said of the subject, and its possessive | <bdi lang="es-Latn-CU">ella es mi hermana</bdi><br><bdi lang="es-Latn-CU">ellas son mis hermanas</bdi><br><bdi lang="es-Latn-CU">ellos son mis hermanos</bdi><br><bdi lang="es-Latn-CU">nosotras somos mis hermanas</bdi><br><bdi lang="es-Latn-CU">nosotros somos mis hermanos</bdi><br><bdi lang="es-Latn-CU">tú eres mi hermano</bdi><br><bdi lang="es-Latn-CU">usted es mi hermano</bdi><br><bdi lang="es-Latn-CU">ustedes son mis hermanos</bdi><br><bdi lang="es-Latn-CU">él es mi hermano</bdi> |
| <bdi lang="es-Latn-CU">él es mi hermano</bdi>: never yo or nosotros: no one is one's own brother (#17) | <bdi lang="es-Latn-CU">ella es mi hermana</bdi><br><bdi lang="es-Latn-CU">ellas son mis hermanas</bdi><br><bdi lang="es-Latn-CU">ellos son mis hermanos</bdi><br><bdi lang="es-Latn-CU">tú eres mi hermano</bdi><br><bdi lang="es-Latn-CU">ustedes son mis hermanos</bdi> |
| <bdi lang="es-Latn-CU">él es tu hermano</bdi>: never tú; ustedes may be others (#17) | <bdi lang="es-Latn-CU">ella es tu hermana</bdi><br><bdi lang="es-Latn-CU">ellas son tus hermanas</bdi><br><bdi lang="es-Latn-CU">ellos son tus hermanos</bdi><br><bdi lang="es-Latn-CU">nosotras somos tus hermanas</bdi><br><bdi lang="es-Latn-CU">nosotros somos tus hermanos</bdi><br><bdi lang="es-Latn-CU">ustedes son tus hermanos</bdi><br><bdi lang="es-Latn-CU">yo soy tu hermano</bdi> |
| <bdi lang="es-Latn-CU">ellos son sus hermanos</bdi>: su: a third person names anyone | <bdi lang="es-Latn-CU">ella es su hermana</bdi><br><bdi lang="es-Latn-CU">ellas son sus hermanas</bdi><br><bdi lang="es-Latn-CU">nosotras somos sus hermanas</bdi><br><bdi lang="es-Latn-CU">nosotros somos sus hermanos</bdi><br><bdi lang="es-Latn-CU">tú eres su hermano</bdi><br><bdi lang="es-Latn-CU">usted es su hermano</bdi><br><bdi lang="es-Latn-CU">yo soy su hermano</bdi><br><bdi lang="es-Latn-CU">él es su hermano</bdi> |
| <bdi lang="es-Latn-CU">ellos son primos</bdi>: a relation each has to the other, bare only of several: never él es primo (#18) | <bdi lang="es-Latn-CU">ellas son primas</bdi><br><bdi lang="es-Latn-CU">nosotras somos primas</bdi><br><bdi lang="es-Latn-CU">nosotros somos primos</bdi> |
| <bdi lang="es-Latn-CU">él es mi vida</bdi>: nor with any other noun said of the subject | <bdi lang="es-Latn-CU">ellas son mis vidas</bdi><br><bdi lang="es-Latn-CU">ellos son mis vidas</bdi><br><bdi lang="es-Latn-CU">tú eres mi vida</bdi><br><bdi lang="es-Latn-CU">ustedes son mis vidas</bdi> |
| <bdi lang="es-Latn-CU">él vive en mi casa</bdi>: a possessive elsewhere is nothing said of the subject | <bdi lang="es-Latn-CU">ellas viven en mi casa</bdi><br><bdi lang="es-Latn-CU">ellos viven en mi casa</bdi><br><bdi lang="es-Latn-CU">nosotras vivimos en mi casa</bdi><br><bdi lang="es-Latn-CU">nosotros vivimos en mi casa</bdi><br><bdi lang="es-Latn-CU">tú vives en mi casa</bdi><br><bdi lang="es-Latn-CU">ustedes viven en mi casa</bdi><br><bdi lang="es-Latn-CU">yo vivo en mi casa</bdi> |
| <bdi lang="es-Latn-CU">yo soy el último</bdi>: el último: the article on an adjective | <bdi lang="es-Latn-CU">ella es la última</bdi><br><bdi lang="es-Latn-CU">ellas son las últimas</bdi><br><bdi lang="es-Latn-CU">ellos son los últimos</bdi><br><bdi lang="es-Latn-CU">nosotras somos las últimas</bdi><br><bdi lang="es-Latn-CU">nosotros somos los últimos</bdi><br><bdi lang="es-Latn-CU">tú eres el último</bdi><br><bdi lang="es-Latn-CU">usted es el último</bdi><br><bdi lang="es-Latn-CU">ustedes son los últimos</bdi><br><bdi lang="es-Latn-CU">él es el último</bdi> |
| <bdi lang="es-Latn-CU">yo soy mi familia</bdi>: a group noun keeps its own number | <bdi lang="es-Latn-CU">ella es mi familia</bdi><br><bdi lang="es-Latn-CU">ellas son mi familia</bdi><br><bdi lang="es-Latn-CU">ellos son mi familia</bdi><br><bdi lang="es-Latn-CU">nosotras somos mi familia</bdi><br><bdi lang="es-Latn-CU">nosotros somos mi familia</bdi><br><bdi lang="es-Latn-CU">tú eres mi familia</bdi><br><bdi lang="es-Latn-CU">usted es mi familia</bdi><br><bdi lang="es-Latn-CU">ustedes son mi familia</bdi><br><bdi lang="es-Latn-CU">él es mi familia</bdi> |
| <bdi lang="es-Latn-CU">nosotros somos hermanos</bdi>: a value the token chose of what its lexeme has is not the new one's (#478) | <bdi lang="es-Latn-CU">ellas son hermanas</bdi><br><bdi lang="es-Latn-CU">ellos son hermanos</bdi><br><bdi lang="es-Latn-CU">nosotras somos hermanas</bdi><br><bdi lang="es-Latn-CU">ustedes son hermanos</bdi> |
| <bdi lang="es-Latn-CU">yo me levanto</bdi>: a reflexive verb's pronoun is its subject's (#13) | <bdi lang="es-Latn-CU">ella se levanta</bdi><br><bdi lang="es-Latn-CU">ellas se levantan</bdi><br><bdi lang="es-Latn-CU">ellos se levantan</bdi><br><bdi lang="es-Latn-CU">nosotras nos levantamos</bdi><br><bdi lang="es-Latn-CU">nosotros nos levantamos</bdi><br><bdi lang="es-Latn-CU">tú te levantas</bdi><br><bdi lang="es-Latn-CU">usted se levanta</bdi><br><bdi lang="es-Latn-CU">ustedes se levantan</bdi><br><bdi lang="es-Latn-CU">él se levanta</bdi> |
| <bdi lang="es-Latn-CU">él se levanta</bdi>: and from se (#13) | <bdi lang="es-Latn-CU">ellas se levantan</bdi><br><bdi lang="es-Latn-CU">ellos se levantan</bdi><br><bdi lang="es-Latn-CU">nosotras nos levantamos</bdi><br><bdi lang="es-Latn-CU">nosotros nos levantamos</bdi><br><bdi lang="es-Latn-CU">tú te levantas</bdi><br><bdi lang="es-Latn-CU">ustedes se levantan</bdi><br><bdi lang="es-Latn-CU">yo me levanto</bdi> |
| <bdi lang="es-Latn-CU">nosotros nos reímos</bdi>: from nos (#13) | <bdi lang="es-Latn-CU">ella se ríe</bdi><br><bdi lang="es-Latn-CU">ellas se ríen</bdi><br><bdi lang="es-Latn-CU">ellos se ríen</bdi><br><bdi lang="es-Latn-CU">tú te ríes</bdi><br><bdi lang="es-Latn-CU">usted se ríe</bdi><br><bdi lang="es-Latn-CU">ustedes se ríen</bdi><br><bdi lang="es-Latn-CU">yo me río</bdi><br><bdi lang="es-Latn-CU">él se ríe</bdi> |
| <bdi lang="es-Latn-CU">ella quiere ducharse</bdi>: never where its se is in the word: yo quiero ducharme (#13) | none |
| <bdi lang="es-Latn-CU">ella va a ducharse</bdi>: nor here (#13) | none |
| <bdi lang="es-Latn-CU">tú te llamas</bdi>: nor with a pronoun no relation joins to its verb (#13) | none |
| <bdi lang="es-Latn-CU">yo estoy orgullosa de ser tu abuela</bdi>: what an infinitive below says of the subject: never tú (#13) | <bdi lang="es-Latn-CU">ella está orgullosa de ser tu abuela</bdi><br><bdi lang="es-Latn-CU">ellas están orgullosas de ser tus abuelas</bdi><br><bdi lang="es-Latn-CU">nosotras estamos orgullosas de ser tus abuelas</bdi><br><bdi lang="es-Latn-CU">usted está orgullosa de ser tu abuela</bdi><br><bdi lang="es-Latn-CU">ustedes están orgullosas de ser tus abuelas</bdi> |
| <bdi lang="es-Latn-CU">ustedes comen juntos</bdi>: juntos of several alone (#13) | <bdi lang="es-Latn-CU">ellas comen juntas</bdi><br><bdi lang="es-Latn-CU">nosotras comemos juntas</bdi><br><bdi lang="es-Latn-CU">nosotros comemos juntos</bdi> |
| <bdi lang="es-Latn-CU">de niña yo vivía</bdi>: de niña goes with its subject (nabu#586) | <bdi lang="es-Latn-CU">de niña ella vivía</bdi><br><bdi lang="es-Latn-CU">de niñas ellas vivían</bdi><br><bdi lang="es-Latn-CU">de niños ellos vivían</bdi><br><bdi lang="es-Latn-CU">de niñas nosotras vivíamos</bdi><br><bdi lang="es-Latn-CU">de niños nosotros vivíamos</bdi><br><bdi lang="es-Latn-CU">de niña tú vivías</bdi><br><bdi lang="es-Latn-CU">de niña usted vivía</bdi><br><bdi lang="es-Latn-CU">de niñas ustedes vivían</bdi><br><bdi lang="es-Latn-CU">de niño él vivía</bdi> |
| <bdi lang="es-Latn-CU">nosotros comíamos</bdi>: the imperfect: yo, él and usted take sg.verb (comía) | <bdi lang="es-Latn-CU">ella comía</bdi><br><bdi lang="es-Latn-CU">ellas comían</bdi><br><bdi lang="es-Latn-CU">ellos comían</bdi><br><bdi lang="es-Latn-CU">tú comías</bdi><br><bdi lang="es-Latn-CU">usted comía</bdi><br><bdi lang="es-Latn-CU">ustedes comían</bdi><br><bdi lang="es-Latn-CU">yo comía</bdi><br><bdi lang="es-Latn-CU">él comía</bdi> |

## Another noun in a noun's place

A composed sentence may put another noun in a noun's place (core `putsAt`, ADR 0171 amendment). Most singular nouns need a
determiner, so what stands in the place of a noun without one is held to its class (`bare`, #588; the owner, 2026-12-23;
REVIEW). A noun that refers by itself, as a person's name does (class `name`: abuela, abuelo, mami, papi), takes another
such noun or a person's name, and a name takes either; a substance (`mass`) takes another substance; a language or a
day another. A bare noun of no class (de niño, tener hambre, hermano as an address) takes none, nor does a place's name,
nor a noun or name right beside a name, which may be one with it (abuela Cachita, tía Marisol, don Pepe). A noun with a
determiner (but mucho, which says only how much), or after al or del, takes any noun of its gender. A name is singular with no lexeme, so one put in for
abuela loses its singular, and abuela put in for a name gains it.

| phrase | offered | the puts |
|---|---|---|
| <bdi lang="es-Latn-CU">abuela tendrá regalos</bdi>, word 1: bare, as a name: another such noun or a person's name, never mata or Havana | `mata`, `mami`, `marisol`, `hermano`, `habana` | <bdi lang="es-Latn-CU">mami tendrá regalos</bdi><br><bdi lang="es-Latn-CU">Marisol tendrá regalos</bdi> |
| <bdi lang="es-Latn-CU">visita a abuela</bdi>, word 3: after a preposition, the same | `cerveza`, `marisol` | <bdi lang="es-Latn-CU">visita a Marisol</bdi> |
| <bdi lang="es-Latn-CU">mi abuela cocina</bdi>, word 2: with a determiner: any noun, no name | `mata`, `marisol` | <bdi lang="es-Latn-CU">mi mata cocina</bdi> |
| <bdi lang="es-Latn-CU">la abuela cocina</bdi>, word 2: a determiner that states no head counts | `mata`, `marisol` | <bdi lang="es-Latn-CU">la mata cocina</bdi> |
| <bdi lang="es-Latn-CU">de la casa del abuelo</bdi>, word 5: del holds the article | `carro`, `libro`, `daniel` | <bdi lang="es-Latn-CU">de la casa del libro</bdi> |
| <bdi lang="es-Latn-CU">Daniel habla inglés</bdi>, word 1: a name: another, or a noun standing as one | `yasiel`, `abuelo`, `libro`, `miami` | <bdi lang="es-Latn-CU">Yasiel habla inglés</bdi><br><bdi lang="es-Latn-CU">abuelo habla inglés</bdi> |
| <bdi lang="es-Latn-CU">vive en Miami</bdi>, word 3: a place's name is of no class: not swapped | `daniel`, `hialeah`, `abuelo` | none |
| <bdi lang="es-Latn-CU">abuelo Pepe tuvo suerte</bdi>, word 1: beside a name: not swapped | `papi`, `daniel` | none |
| <bdi lang="es-Latn-CU">tía Marisol viene</bdi>, word 2: a name after a title: not swapped | `lili`, `abuela` | none |
| <bdi lang="es-Latn-CU">tú tomas café con leche</bdi>, word 3: a substance: another substance | `sillón`, `arroz`, `papi` | <bdi lang="es-Latn-CU">tú tomas arroz con leche</bdi> |
| <bdi lang="es-Latn-CU">mucho café</bdi>, word 2: mucho says how much, not which: still a substance | `sillón`, `arroz` | <bdi lang="es-Latn-CU">mucho arroz</bdi> |
| <bdi lang="es-Latn-CU">compró regalos</bdi>, word 2: a bare plural: any noun | `libro` | <bdi lang="es-Latn-CU">compró libros</bdi> |
| <bdi lang="es-Latn-CU">tiene hambre</bdi>, word 2: of no class: not swapped | `agua`, `casa` | none |
| <bdi lang="es-Latn-CU">hablo español</bdi>, word 2: a language: another | `libro`, `inglés` | <bdi lang="es-Latn-CU">hablo inglés</bdi> |

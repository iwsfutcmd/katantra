# apc phrases: agreement across words (generated)
Written by tools/notes/apc-phrases.ts from languages/apc: never by hand.
Merging across words: each phrase is its words joined by their relations (a token's `head` and `rel`). One merge: a word
merges onto its head's phrase as a lexeme merges onto its word, by its part of speech's `on` in language.yaml's
`phrase`. A subject (`nsubj`) has its person, gender and number marked on its verb (`marks`): the verb takes them, by
`mergeFor`, in place of the person lexemes it was given (Kline 2022, p. 26, 60, 95-104). A participle or an adjective that is
its predicate takes its gender and number alone: it says no person. A subject may stand before or after its verb. A noun or a
name heads a third person's phrase (`realises: {Person: '3'}`). Every form is REVIEW.

An adjective (`amod`) follows its noun and shares its gender and number (`agrees`). An owner (`nmod:poss`) follows the
noun it owns, which takes no article (the construct: bet Rami); a pronoun owner is a suffix (poss-1sg …), which brings
`Person[psor]`, `Number[psor]` and `Gender[psor]` onto its noun, never the noun's own person (ADR 0166). The object
suffixes bring `Person[obj]` and the rest likewise.

Definiteness (#261, Kline 2022, pp. 11-12; REVIEW): the article (el, hal) is a lexeme that brings `Definite=Def`; a noun
or an adjective without it is indefinite (its role's `default`). An attributive adjective shares its noun's definiteness
(`agrees`): el bet el kbir, bet kbir. So an adjective without the article after a definite noun is no attribute but its
predicate (el bet kbir, the house is big), and `findHeads` finds the noun its subject. A noun is definite by its article, a
pronoun suffix (betna 2arib) or a definite owner after it (bet Rami kbir), which bring `Definite=Def` onto it; a name is so of
itself, and jeddo and teta as names of relatives. A noun with none of these is no subject of an adjective (`own`): bet kbir
is a big house.

Deflected agreement (#474; REVIEW): a plural that names no person takes the plural or the feminine singular alike, on its
verb, its predicate and its adjective (el siyyarat ghalyin, el siyyarat ghalye). Al-Masri (2015), pp. 105 and 140, has a
non-human plural's verb feminine singular; Kline (2022), pp. 11-12, has the plural as the usual adjective for things as for
people, and the feminine singular as possible. So the course may write either (`unmarked`'s `as`), and the accept sets
take both. A noun names a person where its entry says `semantic: [person]` (ADR 0186): its plural takes the plural alone.
A dual takes the plural (#16; Kline 2022, p. 11; REVIEW): yomen mni7in, benten ra7o. Its verb and predicate leave its
number for the plural (`unmarked`), and its adjective is plural (`as`); never the singular.
Not stated: the feminine plural in -at (Kline p. 12, for a few nouns; Al-Masri p. 24), which the course does not teach.

To try one, open Nabu's phrase explorer in debug mode (the course's Data pages link it), or write the phrase in this page's
shorthand into its address: `#/apc/apc-Arab/standard/phrases/w=ana>2:nsubj *ra7,perf-3ms` (words apart by spaces, each
its lexemes apart by commas, the base marked *, then `>head:rel`).

## ra7, he went: the past's person endings

| subject | | the phrase | the head |
|---|---|---|---|
| ana | I | <bdi lang="apc-Arab" dir="rtl">أنا رحت</bdi> | **ra7** + perf-1sg (in place of perf-3ms) |
| enta | you (a man) | <bdi lang="apc-Arab" dir="rtl">إنت رحت</bdi> | **ra7** + perf-2ms (in place of perf-3ms) |
| enti | you (a woman) | <bdi lang="apc-Arab" dir="rtl">إنتي رحتي</bdi> | **ra7** + perf-2fs (in place of perf-3ms) |
| huwwe | he | <bdi lang="apc-Arab" dir="rtl">هو راح</bdi> | **ra7** + perf-3ms |
| hiyye | she | <bdi lang="apc-Arab" dir="rtl">هي راحت</bdi> | **ra7** + perf-3fs (in place of perf-3ms) |
| nehna | we | <bdi lang="apc-Arab" dir="rtl">نحنا رحنا</bdi> | **ra7** + perf-1pl (in place of perf-3ms) |
| ento | you (several) | <bdi lang="apc-Arab" dir="rtl">إنتو رحتوا</bdi> | **ra7** + perf-2pl (in place of perf-3ms) |
| henne | they | <bdi lang="apc-Arab" dir="rtl">هن راحوا</bdi> | **ra7** + perf-3pl (in place of perf-3ms) |
| ebn | the son | <bdi lang="apc-Arab" dir="rtl">الإبن راح</bdi> | **ra7** + perf-3ms |
| bent | the daughter | <bdi lang="apc-Arab" dir="rtl">البنت راحت</bdi> | **ra7** + perf-3fs (in place of perf-3ms) |
| wlad | the children | <bdi lang="apc-Arab" dir="rtl">الولاد راحوا</bdi> | **ra7** + perf-3pl (in place of perf-3ms) |
| siyyara | the cars | <bdi lang="apc-Arab" dir="rtl">السيارات راحوا</bdi> | **ra7** + perf-3pl (in place of perf-3ms) |
| rami | Rami | <bdi lang="apc-Arab" dir="rtl">رامي راح</bdi> | **ra7** + perf-3ms |

## byru7, he goes: the present's prefixes and endings

| subject | | the phrase | the head |
|---|---|---|---|
| ana | I | <bdi lang="apc-Arab" dir="rtl">أنا بروح</bdi> | ind + impf-1sg + **ra7** (in place of impf-3, ms.verb) |
| enta | you (a man) | <bdi lang="apc-Arab" dir="rtl">إنت بتروح</bdi> | ind + impf-2 + **ra7** + ms.verb (in place of impf-3) |
| enti | you (a woman) | <bdi lang="apc-Arab" dir="rtl">إنتي بتروحي</bdi> | ind + impf-2 + **ra7** + fs.verb (in place of impf-3, ms.verb) |
| huwwe | he | <bdi lang="apc-Arab" dir="rtl">هو بيروح</bdi> | ind + impf-3 + **ra7** + ms.verb |
| hiyye | she | <bdi lang="apc-Arab" dir="rtl">هي بتروح</bdi> | ind + impf-3fs + **ra7** (in place of impf-3, ms.verb) |
| nehna | we | <bdi lang="apc-Arab" dir="rtl">نحنا منروح</bdi> | ind + impf-1pl + **ra7** (in place of impf-3, ms.verb) |
| ento | you (several) | <bdi lang="apc-Arab" dir="rtl">إنتو بتروحوا</bdi> | ind + impf-2 + **ra7** + pl.verb (in place of impf-3, ms.verb) |
| henne | they | <bdi lang="apc-Arab" dir="rtl">هن بيروحوا</bdi> | ind + impf-3 + **ra7** + pl.verb (in place of ms.verb) |
| ebn | the son | <bdi lang="apc-Arab" dir="rtl">الإبن بيروح</bdi> | ind + impf-3 + **ra7** + ms.verb |
| bent | the daughter | <bdi lang="apc-Arab" dir="rtl">البنت بتروح</bdi> | ind + impf-3fs + **ra7** (in place of impf-3, ms.verb) |
| wlad | the children | <bdi lang="apc-Arab" dir="rtl">الولاد بيروحوا</bdi> | ind + impf-3 + **ra7** + pl.verb (in place of ms.verb) |
| siyyara | the cars | <bdi lang="apc-Arab" dir="rtl">السيارات بيروحوا</bdi> | ind + impf-3 + **ra7** + pl.verb (in place of ms.verb) |
| rami | Rami | <bdi lang="apc-Arab" dir="rtl">رامي بيروح</bdi> | ind + impf-3 + **ra7** + ms.verb |

## raye7, going: a participle's gender and number

| subject | | the phrase | the head |
|---|---|---|---|
| ana | I | <bdi lang="apc-Arab" dir="rtl">أنا رايحة</bdi> | **ra7** + ptcp + fs (in place of ms) |
| enta | you (a man) | <bdi lang="apc-Arab" dir="rtl">إنت رايح</bdi> | **ra7** + ptcp + ms |
| enti | you (a woman) | <bdi lang="apc-Arab" dir="rtl">إنتي رايحة</bdi> | **ra7** + ptcp + fs (in place of ms) |
| huwwe | he | <bdi lang="apc-Arab" dir="rtl">هو رايح</bdi> | **ra7** + ptcp + ms |
| hiyye | she | <bdi lang="apc-Arab" dir="rtl">هي رايحة</bdi> | **ra7** + ptcp + fs (in place of ms) |
| nehna | we | <bdi lang="apc-Arab" dir="rtl">نحنا رايحين</bdi> | **ra7** + ptcp + pl (in place of ms) |
| ento | you (several) | <bdi lang="apc-Arab" dir="rtl">إنتو رايحين</bdi> | **ra7** + ptcp + pl (in place of ms) |
| henne | they | <bdi lang="apc-Arab" dir="rtl">هن رايحين</bdi> | **ra7** + ptcp + pl (in place of ms) |
| ebn | the son | <bdi lang="apc-Arab" dir="rtl">الإبن رايح</bdi> | **ra7** + ptcp + ms |
| bent | the daughter | <bdi lang="apc-Arab" dir="rtl">البنت رايحة</bdi> | **ra7** + ptcp + fs (in place of ms) |
| wlad | the children | <bdi lang="apc-Arab" dir="rtl">الولاد رايحين</bdi> | **ra7** + ptcp + pl (in place of ms) |
| siyyara | the cars | <bdi lang="apc-Arab" dir="rtl">السيارات رايحين</bdi> | **ra7** + ptcp + pl (in place of ms) |
| rami | Rami | <bdi lang="apc-Arab" dir="rtl">رامي رايح</bdi> | **ra7** + ptcp + ms |

## mni7, well: a predicate's gender and number

| subject | | the phrase | the head |
|---|---|---|---|
| ana | I | <bdi lang="apc-Arab" dir="rtl">أنا منيحة</bdi> | **mni7** + fs (in place of ms) |
| enta | you (a man) | <bdi lang="apc-Arab" dir="rtl">إنت منيح</bdi> | **mni7** + ms |
| enti | you (a woman) | <bdi lang="apc-Arab" dir="rtl">إنتي منيحة</bdi> | **mni7** + fs (in place of ms) |
| huwwe | he | <bdi lang="apc-Arab" dir="rtl">هو منيح</bdi> | **mni7** + ms |
| hiyye | she | <bdi lang="apc-Arab" dir="rtl">هي منيحة</bdi> | **mni7** + fs (in place of ms) |
| nehna | we | <bdi lang="apc-Arab" dir="rtl">نحنا مناح</bdi> | **mni7** + pl (in place of ms) |
| ento | you (several) | <bdi lang="apc-Arab" dir="rtl">إنتو مناح</bdi> | **mni7** + pl (in place of ms) |
| henne | they | <bdi lang="apc-Arab" dir="rtl">هن مناح</bdi> | **mni7** + pl (in place of ms) |
| ebn | the son | <bdi lang="apc-Arab" dir="rtl">الإبن منيح</bdi> | **mni7** + ms |
| bent | the daughter | <bdi lang="apc-Arab" dir="rtl">البنت منيحة</bdi> | **mni7** + fs (in place of ms) |
| wlad | the children | <bdi lang="apc-Arab" dir="rtl">الولاد مناح</bdi> | **mni7** + pl (in place of ms) |
| siyyara | the cars | <bdi lang="apc-Arab" dir="rtl">السيارات مناح</bdi> | **mni7** + pl (in place of ms) |
| rami | Rami | <bdi lang="apc-Arab" dir="rtl">رامي منيح</bdi> | **mni7** + ms |

## Adjectives and owners

| | the phrase | the adjective or owner |
|---|---|---|
| a house, big | <bdi lang="apc-Arab" dir="rtl">بيت كبير</bdi> | **kbir** + ms |
| a car, big: the feminine | <bdi lang="apc-Arab" dir="rtl">سيارة كبيرة</bdi> | **kbir** + fs |
| a daughter, little: the feminine | <bdi lang="apc-Arab" dir="rtl">بنت زغيرة</bdi> | **zghir** + fs |
| children, well: the plural | <bdi lang="apc-Arab" dir="rtl">ولاد مناح</bdi> | **mni7** + pl |
| Rami's house: the construct | <bdi lang="apc-Arab" dir="rtl">بيت رامي</bdi> | rami |
| the big house: the article on both | <bdi lang="apc-Arab" dir="rtl">البيت الكبير</bdi> | el + **kbir** + ms |
| cars, good: the plural | <bdi lang="apc-Arab" dir="rtl">سيارات مناح</bdi> | **mni7** + pl |
| cars, good: the feminine singular, as a plural that names no person may take | <bdi lang="apc-Arab" dir="rtl">سيارات منيحة</bdi> | **mni7** + fs |
| the good cars, in the feminine singular | <bdi lang="apc-Arab" dir="rtl">السيارات المنيحة</bdi> | el + **mni7** + fs |

## Prepositions and determiners

A preposition (`case`) stands before its noun, which may be definite or not and does not change (Kline 2022, p. 50); so
does a determiner (`det`). The article brings `Definite=Def` onto its noun from a word of its own (Arabizi el bet) as it
does inside one word (البيت), and so does a preposition written with it (3al bet), whose token states `det` (#560).
REVIEW.

| | the phrase |
|---|---|
| a preposition before an indefinite noun | <bdi lang="apc-Arab" dir="rtl">ب بيت</bdi> |
| before a definite noun | <bdi lang="apc-Arab" dir="rtl">مع البنت</bdi> |
| before a name | <bdi lang="apc-Arab" dir="rtl">من بيروت</bdi> |
| the article a word apart, on the noun and its adjective | <bdi lang="apc-Arab" dir="rtl">ال بيت ال كبير</bdi> |
| a preposition written with the article | <bdi lang="apc-Arab" dir="rtl">عال بيت ال كبير</bdi> |
| a determiner that brings no definiteness | <bdi lang="apc-Arab" dir="rtl">كل يوم</bdi> |
| refused: a preposition after its noun | ✗ attach b (at before) |
| refused: an attribute with the article, a word apart, after a noun without it | ✗ twice Definite (2, bet) |

## What the rules refuse

| | |
|---|---|
| ✗ twice Gender (ms, siyyara) | An adjective that does not agree: a car is feminine, kbir masculine. |
| ✗ attach kbir (at after) | An adjective before its noun: it follows it (`at: after`). |
| ✗ twice Person (1, 2) | Two subjects marking two persons on one verb: the person is marked twice. |
| ✗ twice Number (fs, wlad) | A feminine singular beside a plural that names people: children are people. |
| ✗ twice Number (ms, siyyara) | A masculine singular beside a plural: neither the plural nor the feminine singular. |
| ✗ twice Definite (el, bet) | An attribute with the article after a noun without it: a house is indefinite. |

## Heads found by the merge

A course's tokens may state no head: core `findHeads` finds them by the same merge. A word attaches onto another by a
relation of its part of speech's `on` only where the two, merged, are what the sentence writes and the head marks a value
the word decides. Where two heads would take a word (two predicates joined by w or aw, a subject in two clauses, a name
called beside a pronoun: Rami, enta jou3an?, a time or place noun beside the subject: el ta2s 7elo el yom), the course
states it on its token (`n`, `head`, `rel`; the time or place noun `obl`, an ordinal's noun `nmod`). Each row is a
course sentence's tokens.

| sentence | the words | found | unsettled |
|---|---|---|---|
| s.past.1: a verb with no subject: nothing to find | <bdi lang="apc-Arab" dir="rtl">رحت</bdi> | none |  |
| ana-ra7t: the verb's ending marks its subject | <bdi lang="apc-Arab" dir="rtl">أنا رحت</bdi> | 1 → 2 nsubj |  |
| hiyye-lebneniyye: a predicate's gender and number mark its subject | <bdi lang="apc-Arab" dir="rtl">هي لبنانية</bdi> | 1 → 2 nsubj |  |
| frame-obj: bread is eaten, and a transitive verb's subject stands before it: the object | <bdi lang="apc-Arab" dir="rtl">أكل الخبز</bdi> | 2 → 1 obj |  |
| frame-both: the subject before, the object after | <bdi lang="apc-Arab" dir="rtl">بنتي أكلت لبن</bdi> | 1 → 2 nsubj, 3 → 2 obj |  |
| frame-time: today is not eaten: no object, the noun says when | <bdi lang="apc-Arab" dir="rtl">أكل اليوم</bdi> | none |  |
| frame-obl: where to, by the preposition its slot takes | <bdi lang="apc-Arab" dir="rtl">سامي راح عالشغل</bdi> | 1 → 2 nsubj, 3 → 2 obl |  |
| frame-case: a noun with another preposition is neither the subject nor where to | <bdi lang="apc-Arab" dir="rtl">سامي راح بالسيارة</bdi> | 1 → 2 nsubj |  |
| frame-clitic: the ending is the object | <bdi lang="apc-Arab" dir="rtl">نور شافته</bdi> | 1 → 2 nsubj |  |
| frame-owner: a noun after a bare one is its owner, no argument | <bdi lang="apc-Arab" dir="rtl">شرب فنجان تيتا</bdi> | 2 → 1 obj |  |
| bet-kbir: a big house: a noun nothing makes definite is no subject of an adjective, and an attribute is read off its place (`placeHeads`) | <bdi lang="apc-Arab" dir="rtl">بيت كبير</bdi> | none |  |
| ebn-ra7: a noun beside a verb that may leave its subject out, by the verb's frame (ADR 0186) | <bdi lang="apc-Arab" dir="rtl">إبن راح</bdi> | 1 → 2 nsubj |  |
| el-bet-kbir: a bare adjective after a definite noun: its predicate, the noun its subject | <bdi lang="apc-Arab" dir="rtl">البيت كبير</bdi> | 1 → 2 nsubj |  |
| el-siyyarat-mni7a: a feminine singular predicate beside a plural that names no person: the plural its subject | <bdi lang="apc-Arab" dir="rtl">السيارات منيحة</bdi> | 1 → 2 nsubj |  |
| el-wlad-mni7a: the same beside a plural that names people: not its subject | <bdi lang="apc-Arab" dir="rtl">الولاد منيحة</bdi> | none |  |
| el-bet-el-kbir: the article on both: an attribute, or a definite predicate (the house is the big one): neither is found | <bdi lang="apc-Arab" dir="rtl">البيت الكبير</bdi> | none |  |
| el-apart: the article a word apart (Arabizi): the noun it stands before is as definite | <bdi lang="apc-Arab" dir="rtl">ال بيت كبير</bdi> | 2 → 3 nsubj |  |
| el-apart-both: the same on both: an attribute | <bdi lang="apc-Arab" dir="rtl">ال بيت ال كبير</bdi> | none |  |
| poss-kbir: a noun with its owner's suffix is definite: the subject | <bdi lang="apc-Arab" dir="rtl">بيتنا قريب</bdi> | 1 → 2 nsubj |  |
| name-owner: a noun a name owns is definite: the subject, never the name | <bdi lang="apc-Arab" dir="rtl">بيت رامي كبير</bdi> | 1 → 3 nsubj, 2 → 1 nmod:poss |  |
| ordinal: an ordinal before its noun: no predicate | <bdi lang="apc-Arab" dir="rtl">تاني مرة</bdi> | none |  |
| two-nouns: an adjective right after a noun nothing makes definite describes it, and is said of no other word | <bdi lang="apc-Arab" dir="rtl">هيدا زلمة حلو</bdi> | none |  |
| preposition: a noun after a preposition is no subject | <bdi lang="apc-Arab" dir="rtl">أنا فاضي بعد الضهر</bdi> | none |  |

## Left out

What the prompt does not decide, the learner may choose (ADR 0085): the phrase says what a sentence may leave out (core
`phraseVariants`, language.yaml `drop`), and the one merge makes each variant. A subject pronoun may be left out before a
verb that says its person; never before the w of a circumstance ("while"; Kline 2022, p. 177), and never beside a participle or an adjective, which say none (ana ray7a, ana fer7ane); a noun
subject never is. A plural that names no person has its verb, predicate or adjective in the plural or the feminine singular
(#474). A composed sentence (`open`, ADR 0171), which no persons tag decides, takes either gender after ana. Nabu's `nabu variants ../courses/apc --write` adds them to the accept sets. Every row is REVIEW.

| phrase | the variants |
|---|---|
| <bdi lang="apc-Arab" dir="rtl">أنا رحت</bdi>: the past's ending says I | <bdi lang="apc-Arab" dir="rtl">رحت</bdi> |
| <bdi lang="apc-Arab" dir="rtl">هي بتروح</bdi>: the present's prefix says she | <bdi lang="apc-Arab" dir="rtl">بتروح</bdi> |
| <bdi lang="apc-Arab" dir="rtl">أنا رايحة</bdi>: a participle says no person: the pronoun stays | none |
| <bdi lang="apc-Arab" dir="rtl">هي لبنانية</bdi>: a predicate says no person: the pronoun stays | none |
| <bdi lang="apc-Arab" dir="rtl">بنت راحت</bdi>: a noun subject stays | none |
| <bdi lang="apc-Arab" dir="rtl">دقت هي و عم تنطر</bdi>: a pronoun before the w of a circumstance stays | none |
| <bdi lang="apc-Arab" dir="rtl">وصلت هي وتعبانة</bdi>: the same where the w is written with the next word (وتعبانة) | none |
| <bdi lang="apc-Arab" dir="rtl">دقت هي</bdi>: without it, the past's ending says she | <bdi lang="apc-Arab" dir="rtl">دقت</bdi> |
| <bdi lang="apc-Arab" dir="rtl">سيارات راحوا</bdi>: a plural that names no person: its verb plural or feminine singular | <bdi lang="apc-Arab" dir="rtl">سيارات راحت</bdi> |
| <bdi lang="apc-Arab" dir="rtl">سيارات راحت</bdi>: the same, written in the feminine singular | <bdi lang="apc-Arab" dir="rtl">سيارات راحوا</bdi> |
| <bdi lang="apc-Arab" dir="rtl">سيارات بيروحوا</bdi>: the present | <bdi lang="apc-Arab" dir="rtl">سيارات بتروح</bdi> |
| <bdi lang="apc-Arab" dir="rtl">سيارات رايحين</bdi>: a participle | <bdi lang="apc-Arab" dir="rtl">سيارات رايحة</bdi> |
| <bdi lang="apc-Arab" dir="rtl">السيارات مناح</bdi>: a predicate | <bdi lang="apc-Arab" dir="rtl">السيارات منيحة</bdi> |
| <bdi lang="apc-Arab" dir="rtl">سيارات مناح</bdi>: an adjective | <bdi lang="apc-Arab" dir="rtl">سيارات منيحة</bdi> |
| <bdi lang="apc-Arab" dir="rtl">السيارات المنيحة</bdi>: an adjective with the article, written in the feminine singular | <bdi lang="apc-Arab" dir="rtl">السيارات المناح</bdi> |
| <bdi lang="apc-Arab" dir="rtl">السيارات المناح راحوا</bdi>: an adjective and a verb, each either way | <bdi lang="apc-Arab" dir="rtl">السيارات المنيحة راحوا</bdi><br><bdi lang="apc-Arab" dir="rtl">السيارات المناح راحت</bdi><br><bdi lang="apc-Arab" dir="rtl">السيارات المنيحة راحت</bdi> |
| <bdi lang="apc-Arab" dir="rtl">ولاد راحوا</bdi>: a plural that names people: the plural alone | none |
| <bdi lang="apc-Arab" dir="rtl">ولاد مناح</bdi>: its adjective too | none |
| <bdi lang="apc-Arab" dir="rtl">سيارة راحت</bdi>: one thing: its own gender | none |
| <bdi lang="apc-Arab" dir="rtl">يومين مناح</bdi>: a dual: its adjective is plural | none |
| <bdi lang="apc-Arab" dir="rtl">اليومين المناح</bdi>: with the article | none |
| <bdi lang="apc-Arab" dir="rtl">اليومين مناح</bdi>: a dual's predicate | none |
| <bdi lang="apc-Arab" dir="rtl">بنتين راحوا</bdi>: a dual's verb | none |
| <bdi lang="apc-Arab" dir="rtl">بنتين بيروحوا</bdi>: the present | none |
| <bdi lang="apc-Arab" dir="rtl">بنتين رايحين</bdi>: a participle | none |
| ✗: never the singular | ✗ word |
| ✗: nor on its verb | ✗ no-merge |
| <bdi lang="apc-Arab" dir="rtl">أنا فرحانة</bdi>: composed (open): ana says no gender, so the predicate takes either | <bdi lang="apc-Arab" dir="rtl">أنا فرحان</bdi> |
| <bdi lang="apc-Arab" dir="rtl">أنا رحت</bdi>: composed (open): the past's I says no gender, so nothing more | <bdi lang="apc-Arab" dir="rtl">رحت</bdi> |
| <bdi lang="apc-Arab" dir="rtl">هي لبنانية</bdi>: composed (open): hiyye says her gender, so nothing more | none |

## Another noun in a noun's place

A lexical swap (`putsAt`, ADR 0171): what agrees is made again. A noun the lexicon gives no plural is not put in a
plural's place: the broken plural's zero would leave it as its singular is (Nabu #579). A noun only
ever plural (class `plural-only`) is not put in a singular's, where nothing would make what agrees with it plural.

| in | offered | made |
|---|---|---|
| <bdi lang="apc-Arab" dir="rtl">التياب رخيصة</bdi>, word 1: clothes: a plural the class gives (dafeter) or a word cited as one (wlad), never grandpa or Thursday | `jeddo`, `khamis`, `dafter`, `wlad` | <bdi lang="apc-Arab" dir="rtl">الدفاتر رخيصة</bdi><br><bdi lang="apc-Arab" dir="rtl">الولاد رخاص</bdi> (absurd) |
| <bdi lang="apc-Arab" dir="rtl">تيابك حلوة</bdi>, word 1: the same with an owner's ending, which writes letters of its own | `jeddo`, `khamis`, `dafter` | <bdi lang="apc-Arab" dir="rtl">دفاترك حلوة</bdi> |
| <bdi lang="apc-Arab" dir="rtl">فستاني زغير</bdi>, word 1: a singular: never a noun that is only ever plural (Katantra #24) | `bet`, `wlad`, `masari` | <bdi lang="apc-Arab" dir="rtl">بيتي زغير</bdi> |
| <bdi lang="apc-Arab" dir="rtl">الباب مسكر</bdi>, word 1: a passive participle's subject is what is shut (`alternations`): a window, and the boss is absurd | `shebbek`, `mudir` | <bdi lang="apc-Arab" dir="rtl">الشباك مسكر</bdi><br><bdi lang="apc-Arab" dir="rtl">المدير مسكر</bdi> (absurd) |

## A subject swapped

A subject put in another's place (core `swapsAt`, ADR 0171) is never the same person as an object of its clause, free or
joined to its verb, nor the subject another clause has, nor a reflexive (ADR 0183, #601).

| phrase | the swaps |
|---|---|
| obj-1pl: he carries us: never ana or nehna | <bdi lang="apc-Arab" dir="rtl">إنت بتشيلنا</bdi><br><bdi lang="apc-Arab" dir="rtl">إنتي بتشيلينا</bdi><br><bdi lang="apc-Arab" dir="rtl">إنتو بتشيلونا</bdi><br><bdi lang="apc-Arab" dir="rtl">هن بيشيلونا</bdi><br><bdi lang="apc-Arab" dir="rtl">هي بتشيلنا</bdi> |
| obj-2ms: he carries you: never enta, enti or ento | <bdi lang="apc-Arab" dir="rtl">أنا بشيلك</bdi><br><bdi lang="apc-Arab" dir="rtl">هن بيشيلواك</bdi><br><bdi lang="apc-Arab" dir="rtl">هي بتشيلك</bdi><br><bdi lang="apc-Arab" dir="rtl">نحنا منشيلك</bdi> |
| another-verb: at 3, she wrote to me that she is happy: ana and nehna too, for me is another verb's | <bdi lang="apc-Arab" dir="rtl">كتبتلي إنه أنا فرحانة</bdi><br><bdi lang="apc-Arab" dir="rtl">كتبتلي إنه إنت فرحان</bdi><br><bdi lang="apc-Arab" dir="rtl">كتبتلي إنه إنتي فرحانة</bdi><br><bdi lang="apc-Arab" dir="rtl">كتبتلي إنه إنتو فرحانين</bdi><br><bdi lang="apc-Arab" dir="rtl">كتبتلي إنه هن فرحانين</bdi><br><bdi lang="apc-Arab" dir="rtl">كتبتلي إنه هو فرحان</bdi><br><bdi lang="apc-Arab" dir="rtl">كتبتلي إنه نحنا فرحانين</bdi> |
| obj-3ms: I carry him: huwwe too, another man | <bdi lang="apc-Arab" dir="rtl">إنت بتشيله</bdi><br><bdi lang="apc-Arab" dir="rtl">إنتي بتشيليه</bdi><br><bdi lang="apc-Arab" dir="rtl">إنتو بتشيلواه</bdi><br><bdi lang="apc-Arab" dir="rtl">هن بيشيلواه</bdi><br><bdi lang="apc-Arab" dir="rtl">هي بتشيله</bdi><br><bdi lang="apc-Arab" dir="rtl">هو بيشيله</bdi><br><bdi lang="apc-Arab" dir="rtl">نحنا منشيله</bdi> |

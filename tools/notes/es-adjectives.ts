/** The table of what es's adjectives make sense of (languages/es/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("es", "es-Latn/standard", "Left with no frame, as they are said of nearly anything: *bueno, mejor, peor, nuevo, viejo, grande, pequeño, chiquito, lindo, importante, sencillo, querido, mayor, medio, entero, propio, real, social, nacional*, the ordinals, and the words for a nation. *Alto* takes food for *el azúcar está alta* (blood sugar).", [
  ["predicate", "*el,fem,sg *ropa,sg *ser,pres,3sg muy *caro,fem,sg", 2, ["cerveza", "semana"], "after ser: what has a price, no stretch of time"],
  ["attribute", "*comer,pres.1sg *arroz,sg con *frijol,pl *negro,masc,pl", 4, ["zapato", "domingo"], "beside its noun: a colour, no day"],
  ["stated", "*el,fem,sg *ropa,sg *ser,pres,3sg muy *caro,fem,sg>3:xcomp", 2, ["cerveza", "semana"], "its relation to ser stated: the same"],
  ["subject", "*mi,fem,sg *mujer,sg *ser,pres,3sg muy *joven,fem,sg", 2, ["mesa"], "young: a person or an animal"],
  ["unframed", "*el,fem,sg *mesa,sg *ser,pres,3sg *bueno,fem,sg", 2, ["semana", "cerveza"], "good has no frame"],
  ["participle", "*el,masc,sg *arroz,sg *estar,pres,3sg *cocinar,part,masc,sg", 2, ["pollo", "cuchillo"], "a participle that agrees is said of what the verb takes as its object (`alternations`): what is cooked"],
  ["impersonal", "*el,masc,sg *tabaco,sg se.impersonal *cultivar,pres,3sg", 2, ["arroz", "pulóver"], "beside the impersonal *se*: what is grown"],
]);

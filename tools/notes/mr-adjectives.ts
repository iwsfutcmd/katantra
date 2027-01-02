/** The table of what mr's adjectives make sense of (languages/mr/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("mr", "mr-Deva/standard", "Left with no frame, as they are said of nearly anything: *चांगला, छान, वाईट, नवा, जुना* (an old friend too), *मोठा, छोटा, लहान, सुंदर, तिसरा*, and what someone wants or knows (*हवा, माहीत*).", [
  ["predicate", "*amba,dir.sg god *as,prs,3sg", 1, ["caha", "divas"], "before आहे, whose subject nothing marks: sweet, no day"],
  ["person", "*maza,f,dir.sg *bahin,dir.sg hushar *as,prs,3sg", 2, ["mulgi", "kholi"], "clever: a person or an animal, no room"],
  ["attribute", "*ha@Gender=Neut;Number=Sing,dir *hirva,dir.sg,n *ghar,dir.sg *as,prs,3sg", 3, ["pustak", "kam"], "before its noun: a colour, no work"],
  ["white", "*maza,f,dir.sg *khurci,dir.sg *pandhra,dir.sg,f *as,prs,3sg", 2, ["gadi", "bahin"], "white: no person, who would be गोरी"],
]);

export interface Fallacy {
  key: string;
  level: "all" | "older";
  name: string;
  kidName: string;
  definition: string;
  examples: [string, string];
  hint: string;
}

export const STARTER_FALLACIES: Fallacy[] = [
  {
    key: "f-bandwagon", level: "all", name: "Bandwagon", kidName: "Everyone's doing it",
    definition: "Saying something is right or true just because lots of people do it or believe it.",
    examples: [
      "Everyone in my class has the new sneakers, so they must be the best sneakers.",
      "Millions of people watch this show, so it has to be good for you.",
    ],
    hint: "Does lots of people liking something prove it's true or good?",
  },
  {
    key: "f-name-calling", level: "all", name: "Ad hominem", kidName: "Name-calling",
    definition: "Attacking the person making an argument instead of the argument itself.",
    examples: [
      "Don't listen to Sam's idea for the class trip. Sam can't even tie his shoes.",
      "Why would we believe the new coach about practice? She wears ugly hats.",
    ],
    hint: "Is the argument about the idea, or about the person?",
  },
  {
    key: "f-all-or-nothing", level: "all", name: "False dilemma", kidName: "All-or-nothing",
    definition: "Pretending there are only two choices when there are really more.",
    examples: [
      "Either you play soccer every day or you don't care about being healthy.",
      "You either love math or you're bad at it.",
    ],
    hint: "Are there really only two choices here?",
  },
  {
    key: "f-slippery-slope", level: "all", name: "Slippery slope", kidName: "Slippery slope",
    definition: "Claiming one small step will lead to a chain of extreme results, without showing why.",
    examples: [
      "If we let kids have one cookie, next they'll want cake for dinner every night and then nobody will eat vegetables ever again.",
      "If the school lets us wear hats, soon everyone will wear pajamas and nobody will learn anything.",
    ],
    hint: "Does the first step really lead to all those other things?",
  },
  {
    key: "f-authority", level: "all", name: "Appeal to authority", kidName: "Because I said so",
    definition: "Saying something is true just because someone important or famous said it, even if they're not an expert on it.",
    examples: [
      "A famous basketball player says this cereal makes you smarter, so it must be true.",
      "My favorite singer says the moon landing was fake, so I believe it.",
    ],
    hint: "Is this person actually an expert on this topic?",
  },
  {
    key: "f-cherry-picking", level: "all", name: "Cherry-picking", kidName: "Cherry-picking",
    definition: "Only showing the facts that support your side and hiding the ones that don't.",
    examples: [
      "This video game must be easy. My friend beat the first level in two minutes! (He failed the other twenty levels.)",
      "Our team is the best: look, we won our last game! (They lost the nine before it.)",
    ],
    hint: "Are we seeing all the facts, or just the ones that help?",
  },
  {
    key: "f-straw-man", level: "older", name: "Straw man", kidName: "Straw man",
    definition: "Twisting someone's argument into a weaker or sillier version and then attacking that instead.",
    examples: [
      "Maya says we should have less homework. So she thinks kids should never learn anything!",
      "Dad said we should eat less sugar. I guess he wants us to never have fun again.",
    ],
    hint: "Is that really what the other person said?",
  },
  {
    key: "f-false-cause", level: "older", name: "False cause", kidName: "False cause",
    definition: "Assuming that because one thing happened after another, the first thing caused it.",
    examples: [
      "I wore my lucky socks and we won the game, so the socks made us win.",
      "Ice cream sales and sunburns both go up in summer, so ice cream causes sunburns.",
    ],
    hint: "Did one thing really cause the other, or did they just happen together?",
  },
  {
    key: "f-circular", level: "older", name: "Circular reasoning", kidName: "Going in circles",
    definition: "Using the conclusion as the reason for the conclusion.",
    examples: [
      "This book is the best book because it's better than all the other books.",
      "You can trust Jake because Jake is trustworthy.",
    ],
    hint: "Does the reason just repeat the claim in different words?",
  },
  {
    key: "f-red-herring", level: "older", name: "Red herring", kidName: "Changing the subject",
    definition: "Bringing up something unrelated to distract from the real question.",
    examples: [
      "Why didn't you clean your room? Well, my sister's room is messy too, and also it's Friday!",
      "Should our town build a new park? Well, the old library needs paint, you know.",
    ],
    hint: "Does this actually answer the question that was asked?",
  },
  {
    key: "f-emotion", level: "older", name: "Appeal to emotion", kidName: "Tugging at feelings",
    definition: "Using feelings like fear, guilt or pity instead of good reasons to convince someone.",
    examples: [
      "If you don't buy this toy for me, it means you don't love me.",
      "Think of the poor little puppies! Vote for the new mall!",
    ],
    hint: "Is this argument giving reasons, or just trying to make you feel something?",
  },
];

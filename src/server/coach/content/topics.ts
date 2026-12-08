export interface TopicCard {
  key: string;
  level: "all" | "older";
  category: "Everyday" | "School" | "Science" | "Ethics" | "Imagination";
  title: string;
  sides: [string, string];
}

export const STARTER_TOPICS: TopicCard[] = [
  // Everyday
  { key: "t-pets-cats-dogs", level: "all", category: "Everyday", title: "Are dogs better pets than cats?", sides: ["Dogs are better pets", "Cats are better pets"] },
  { key: "t-allowance-chores", level: "all", category: "Everyday", title: "Should kids get paid for doing chores?", sides: ["Yes, kids should be paid for chores", "No, chores are part of being a family"] },
  { key: "t-bedtime", level: "all", category: "Everyday", title: "Should kids choose their own bedtime?", sides: ["Yes, kids should choose", "No, parents should decide"] },
  { key: "t-breakfast", level: "all", category: "Everyday", title: "Is breakfast the most important meal of the day?", sides: ["Yes, it's the most important", "No, it's not special"] },
  { key: "t-video-games-sport", level: "all", category: "Everyday", title: "Should video games count as a sport?", sides: ["Yes, they're a sport", "No, they're not a sport"] },
  { key: "t-city-country", level: "all", category: "Everyday", title: "Is it better to grow up in a city or in the countryside?", sides: ["The city is better", "The countryside is better"] },
  { key: "t-phones-age", level: "all", category: "Everyday", title: "Should kids under 13 have their own smartphone?", sides: ["Yes, they should", "No, they should wait"] },
  // School
  { key: "t-homework-ban", level: "all", category: "School", title: "Should homework be banned?", sides: ["Yes, ban homework", "No, keep homework"] },
  { key: "t-uniforms", level: "all", category: "School", title: "Should all schools have uniforms?", sides: ["Yes, uniforms for everyone", "No, let students choose"] },
  { key: "t-four-day-week", level: "all", category: "School", title: "Should school be four days a week?", sides: ["Yes, four days is better", "No, keep five days"] },
  { key: "t-grades", level: "all", category: "School", title: "Are grades a good way to measure learning?", sides: ["Yes, grades work", "No, there are better ways"] },
  { key: "t-ai-homework", level: "all", category: "School", title: "Should students be allowed to use AI for homework?", sides: ["Yes, with some rules", "No, it should be off-limits"] },
  { key: "t-recess-longer", level: "all", category: "School", title: "Should recess be longer, even if the school day gets longer?", sides: ["Yes, longer recess", "No, keep it as is"] },
  // Science
  { key: "t-pluto", level: "all", category: "Science", title: "Should Pluto be called a planet?", sides: ["Yes, Pluto is a planet", "No, it's a dwarf planet"] },
  { key: "t-zoos", level: "all", category: "Science", title: "Are zoos good for animals?", sides: ["Yes, zoos help animals", "No, zoos harm animals"] },
  { key: "t-mars", level: "all", category: "Science", title: "Should people try to live on Mars?", sides: ["Yes, we should go", "No, we should focus on Earth"] },
  { key: "t-robots-jobs", level: "all", category: "Science", title: "Will robots make life better for most people?", sides: ["Yes, life will get better", "No, it will cause problems"] },
  { key: "t-dinosaurs-back", level: "all", category: "Science", title: "If scientists could bring back dinosaurs, should they?", sides: ["Yes, bring them back", "No, leave them extinct"] },
  { key: "t-plastic-ban", level: "all", category: "Science", title: "Should single-use plastic be banned?", sides: ["Yes, ban it", "No, there are better solutions"] },
  // Imagination
  { key: "t-fly-invisible", level: "all", category: "Imagination", title: "Which superpower is better: flying or invisibility?", sides: ["Flying is better", "Invisibility is better"] },
  { key: "t-past-future", level: "all", category: "Imagination", title: "Would you rather visit the past or the future?", sides: ["The past", "The future"] },
  { key: "t-kid-mayor", level: "all", category: "Imagination", title: "Would a kid make a good mayor?", sides: ["Yes, a kid would be great", "No, it needs an adult"] },
  { key: "t-no-money", level: "all", category: "Imagination", title: "Would the world be better without money?", sides: ["Yes, it would be better", "No, money is useful"] },
  // Ethics (older only)
  { key: "t-lie-feelings", level: "older", category: "Ethics", title: "Is it OK to lie to protect someone's feelings?", sides: ["Yes, sometimes it's kind", "No, honesty matters more"] },
  { key: "t-social-media-age", level: "older", category: "Ethics", title: "Should social media be banned for under-16s?", sides: ["Yes, ban it", "No, teach safe use instead"] },
  { key: "t-voting-16", level: "older", category: "Ethics", title: "Should 16-year-olds be allowed to vote?", sides: ["Yes, lower the voting age", "No, keep it at 18"] },
  { key: "t-animal-testing", level: "older", category: "Ethics", title: "Is it ever right to test medicines on animals?", sides: ["Yes, when it saves lives", "No, never"] },
  { key: "t-rich-tax", level: "older", category: "Ethics", title: "Should very rich people be required to give more to help others?", sides: ["Yes, they should give more", "No, it should be their choice"] },
  { key: "t-cheating-everyone", level: "older", category: "Ethics", title: "If everyone else is cheating in a game, is it fair for you to cheat too?", sides: ["Yes, it evens things out", "No, it's still wrong"] },
  { key: "t-privacy-safety", level: "older", category: "Ethics", title: "Should parents be able to read their teen's messages to keep them safe?", sides: ["Yes, safety comes first", "No, teens deserve privacy"] },
];

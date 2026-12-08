// All headlines here are made up for practice. They are realistic in style,
// but no real product, company or outlet is named.

export interface HeadlineCard {
  key: string;
  level: "all" | "older";
  category: "Ad claim" | "Clickbait" | "Miracle product" | "One-sided statistic";
  text: string;
  /** Who is presented as making the claim (shown to the kid). */
  source: string;
  /** For the coach only: what's missing or tricky. */
  notes: string;
}

export const STARTER_HEADLINES: HeadlineCard[] = [
  { key: "h-dentists", level: "all", category: "Ad claim", text: "9 out of 10 dentists recommend SparkleBrite toothpaste!", source: "A TV ad from the SparkleBrite company", notes: "How many dentists were asked? Who paid them? Were they allowed to pick other brands too? Recommend it over what?" },
  { key: "h-energy-drink", level: "all", category: "Ad claim", text: "ZoomJuice gives you the energy of a champion!", source: "A poster for an energy drink", notes: "'Energy of a champion' is vague and can't be measured. The company wants to sell drinks. Sugar and caffeine aren't mentioned." },
  { key: "h-sneakers", level: "all", category: "Ad claim", text: "Run faster in AeroDash sneakers. Pros wear them!", source: "An online ad from a sneaker company", notes: "Pros may be paid to wear them. No evidence they make you faster. Celebrity endorsement." },
  { key: "h-cereal", level: "all", category: "Ad claim", text: "Choco-Bits cereal: part of a healthy breakfast!", source: "A cereal box", notes: "'Part of' means the rest of the breakfast may be doing the healthy work. Sugar content not mentioned." },
  { key: "h-toy-best", level: "all", category: "Ad claim", text: "The #1 toy every kid wants this year!", source: "A toy store ad", notes: "#1 according to whom? Measured how? The store wants to sell the toy. Bandwagon pressure." },
  { key: "h-app-smarter", level: "all", category: "Ad claim", text: "Kids who use BrainBoost app get smarter in just 7 days!", source: "An app store description written by the app makers", notes: "What does 'smarter' mean? Compared to whom? Who did the study? Kids naturally learn over 7 days anyway." },
  { key: "h-shocked", level: "all", category: "Clickbait", text: "You WON'T BELIEVE what this cat did next!!!", source: "A video website headline", notes: "Designed to make you click, not to inform. Gives no information. Exaggeration with capital letters." },
  { key: "h-teachers-hate", level: "all", category: "Clickbait", text: "Teachers HATE this one simple homework trick!", source: "A pop-up ad on a game website", notes: "Classic clickbait formula. No source, no evidence. Probably selling something." },
  { key: "h-scientists-baffled", level: "all", category: "Clickbait", text: "Scientists BAFFLED by mysterious lights in the sky!", source: "A post shared on social media", notes: "Which scientists? Usually unnamed. 'Baffled' is dramatic; there may be a simple explanation. Check reliable sources." },
  { key: "h-end-of-summer", level: "all", category: "Clickbait", text: "Summer vacation could be CANCELLED forever, experts say", source: "A website called KidBuzzNow", notes: "'Could be' is doing a lot of work. Which experts? Fear-based headline. Check if any real decision exists." },
  { key: "h-secret-food", level: "older", category: "Clickbait", text: "Doctors are hiding this one food that melts fat overnight", source: "A sponsored post", notes: "Conspiracy framing ('hiding'). Sponsored = paid. Impossible claim. No named doctors." },
  { key: "h-bracelet", level: "all", category: "Miracle product", text: "MagnaBand bracelet improves balance and focus instantly!", source: "A website selling the bracelet", notes: "Seller is making the claim. 'Instantly' is suspicious. No scientific evidence for magnetic bracelets. Placebo effect." },
  { key: "h-grow-taller", level: "all", category: "Miracle product", text: "Grow 3 inches taller with TallUp gummies!", source: "An online store ad", notes: "Height is mostly genetics and normal growth. Kids grow anyway, so testimonials prove nothing. Seller benefits." },
  { key: "h-learn-language", level: "all", category: "Miracle product", text: "Learn any language in your sleep with SleepSpeak headphones!", source: "A late-night TV commercial", notes: "Too good to be true. No real evidence for sleep learning languages. Who benefits?" },
  { key: "h-water-cure", level: "older", category: "Miracle product", text: "This special water cures colds, headaches AND bad grades!", source: "A video from the company that sells the water", notes: "Cures too many unrelated things. Seller's own video. No independent tests." },
  { key: "h-plant-spray", level: "all", category: "Miracle product", text: "Spray GreenGenie on any plant and it will NEVER die!", source: "A garden store flyer", notes: "'Never' is an absolute claim. Plants need water and light. Who tested it?" },
  { key: "h-gamers-grades", level: "all", category: "One-sided statistic", text: "Kids who play video games get better grades, study finds!", source: "A gaming magazine", notes: "Who funded the study? Correlation vs causation. Which games, how much? The magazine wants you to like games." },
  { key: "h-crime-up", level: "older", category: "One-sided statistic", text: "Bike thefts up 100% in our town!", source: "A neighborhood newsletter", notes: "100% could mean 2 thefts became 4. Compared to when? Raw numbers missing." },
  { key: "h-drink-milk", level: "all", category: "One-sided statistic", text: "Kids who drink milk are 50% taller!", source: "An ad from a dairy company", notes: "50% taller than whom? Impossible-sounding number. Dairy company benefits. Correlation not causation." },
  { key: "h-survey-pizza", level: "all", category: "One-sided statistic", text: "Survey: 95% of kids say pizza should be served every day at school", source: "A pizza restaurant's social media post", notes: "Who was surveyed? Maybe kids at the pizza restaurant. Leading question? Pizza company benefits." },
  { key: "h-screens-bad", level: "all", category: "One-sided statistic", text: "Screens are destroying kids' brains, new report says", source: "A website selling screen-free summer camps", notes: "Seller benefits from fear. 'Destroying' is extreme. Which report? What did it actually measure?" },
  { key: "h-electric-car", level: "older", category: "One-sided statistic", text: "Our electric scooter saves you $1,000 a year!", source: "A scooter company ad", notes: "Compared to what? Assumes you'd otherwise pay for a car or rides. Cost of the scooter and charging not mentioned." },
  { key: "h-reviews", level: "all", category: "Ad claim", text: "Over 10,000 five-star reviews!", source: "An online shop selling a backpack", notes: "Reviews can be fake or paid. How many total reviews? What do the bad reviews say?" },
  { key: "h-limited", level: "all", category: "Ad claim", text: "Only 3 left! Buy NOW before they're gone!", source: "A website pop-up", notes: "Urgency pressure. Number may be fake. Designed to stop you thinking before buying." },
  { key: "h-natural", level: "older", category: "Miracle product", text: "100% natural, so it's totally safe!", source: "A label on a herbal supplement", notes: "Natural doesn't mean safe (poison ivy is natural). Appeal to nature. Who checked safety?" },
];

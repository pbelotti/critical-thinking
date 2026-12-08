import type { Cluster, QuestionTag } from "../philosophy-map.js";

/** Issues that several philosophers answer differently, so a kid can pick who to argue against. */
export const CLUSTERS: Cluster[] = [
  // happiness
  { id: "stuff", topic: "happiness", question: "Do you need lots of stuff to be happy?" },
  { id: "good-life", topic: "happiness", question: "Is feeling good the most important thing in life?" },
  { id: "hard-times", topic: "happiness", question: "Can you still be happy when life gets hard?" },
  // right_wrong
  { id: "best-results", topic: "right_wrong", question: "Is the right thing always whatever turns out best?" },
  { id: "feel-or-reason", topic: "right_wrong", question: "Do feelings or reason tell you what's right?" },
  { id: "born-good", topic: "right_wrong", question: "Are people born good or born selfish?" },
  { id: "helping", topic: "right_wrong", question: "How much do we have to help other people?" },
  // fairness
  { id: "who-in-charge", topic: "fairness", question: "Do we need a strong boss to keep order and keep us safe?" },
  { id: "who-rules", topic: "fairness", question: "Who should get to run the country?" },
  { id: "rich-poor", topic: "fairness", question: "Is it fair that some people have way more than others?" },
  { id: "group-decisions", topic: "fairness", question: "How should a group make a fair decision?" },
  // freedom
  { id: "free-will", topic: "freedom", question: "Are your choices really up to you?" },
  { id: "free-speech", topic: "freedom", question: "Should people be free to say and believe what they want?" },
  { id: "what-freedom", topic: "freedom", question: "What does it really mean to be free?" },
  { id: "crowd", topic: "freedom", question: "Should you think for yourself or go with the crowd?" },
  // truth
  { id: "senses-or-reason", topic: "truth", question: "Does knowing start with your senses or your mind?" },
  { id: "sure-real", topic: "truth", question: "Can you ever be sure what's real?" },
  { id: "relative-truth", topic: "truth", question: "Is truth the same for everyone?" },
  { id: "causes", topic: "truth", question: "Can we really know what causes what?" },
  { id: "word-meaning", topic: "truth", question: "Where do words and stories get their meaning?" },
  // mind
  { id: "same-you", topic: "mind", question: "Is there a lasting 'you' that stays the same?" },
  { id: "mind-body", topic: "mind", question: "Is your mind just your body and brain?" },
  { id: "emotions", topic: "mind", question: "Should your thinking be the boss of your feelings?" },
  { id: "recognition", topic: "mind", question: "Do other people shape who you are?" },
  // mysteries
  { id: "god", topic: "mysteries", question: "Can we figure out whether God exists?" },
  { id: "made-of", topic: "mysteries", question: "What is everything really made of?" },
  { id: "change-real", topic: "mysteries", question: "Is everything always changing, or is change fake?" },
  { id: "best-world", topic: "mysteries", question: "If the world is good, why is there so much bad?" },
  { id: "meaning", topic: "mysteries", question: "Does life have a meaning, and where does it come from?" },
  // nature
  { id: "animals", topic: "nature", question: "Do animals' feelings matter?" },
  { id: "evolution", topic: "nature", question: "How did living things become the way they are?" },
  { id: "how-science", topic: "nature", question: "How do scientists find out what's true?" },
  // tech
  { id: "machines-think", topic: "tech", question: "Could a machine ever really think?" },
  { id: "screens-life", topic: "tech", question: "Are screens and shows crowding out real life?" },
  { id: "ads", topic: "tech", question: "Do ads and shopping secretly shape what we want?" },
  { id: "news", topic: "tech", question: "Does the news show you the real world?" },
];

export const QUESTION_TAGS: Record<string, QuestionTag> = {
  // thales
  "thales-useless-study": { topic: "nature", stance: "Yes" },
  "thales-natural-causes": { topic: "nature", stance: "Yes, Nature", cluster: "how-science" },
  "thales-water": { topic: "mysteries", stance: "Yes, Water", cluster: "made-of" },
  // anaximander
  "anaximander-first-humans": { topic: "nature", stance: "No, From Fish", cluster: "evolution" },
  "anaximander-floating-earth": { topic: "nature", stance: "No" },
  "anaximander-boundless": { topic: "mysteries", stance: "The Boundless", cluster: "made-of" },
  // laozi
  "laozi-soft-strong": { topic: "happiness", stance: "Soft Wins" },
  "laozi-rule-less": { topic: "fairness", stance: "Lead Less", cluster: "who-in-charge" },
  "laozi-words": { topic: "truth", stance: "No" },
  // pythagoras
  "pythagoras-animals": { topic: "nature", stance: "Yes", cluster: "animals" },
  "pythagoras-music": { topic: "nature", stance: "Yes" },
  "pythagoras-all-number": { topic: "mysteries", stance: "Yes, Numbers", cluster: "made-of" },
  // confucius
  "confucius-golden-rule": { topic: "right_wrong", stance: "Yes" },
  "confucius-lead-by-example": { topic: "fairness", stance: "Lead By Example" },
  "confucius-rituals": { topic: "right_wrong", stance: "Yes, If Sincere" },
  // heraclitus
  "heraclitus-same-person": { topic: "mind", stance: "Yes And No", cluster: "same-you" },
  "heraclitus-opposites": { topic: "happiness", stance: "Yes" },
  "heraclitus-flux": { topic: "mysteries", stance: "Yes, Always Changing", cluster: "change-real" },
  // parmenides
  "parmenides-eyes-or-logic": { topic: "truth", stance: "Logic Wins", cluster: "senses-or-reason" },
  "parmenides-nothing": { topic: "truth", stance: "No" },
  "parmenides-no-change": { topic: "mysteries", stance: "Yes, Illusion", cluster: "change-real" },
  // empedocles
  "empedocles-love-strife": { topic: "mysteries", stance: "Yes, Both" },
  "empedocles-four-elements": { topic: "mysteries", stance: "Four Elements", cluster: "made-of" },
  "empedocles-lucky-combinations": { topic: "nature", stance: "Yes, By Luck", cluster: "evolution" },
  // protagoras
  "protagoras-cold-wind": { topic: "truth", stance: "Both Are Right", cluster: "relative-truth" },
  "protagoras-two-sides": { topic: "truth", stance: "Yes" },
  "protagoras-relative-truth": { topic: "truth", stance: "Yes", cluster: "relative-truth" },
  // buddha
  "buddha-getting-everything": { topic: "happiness", stance: "No", cluster: "stuff" },
  "buddha-middle-way": { topic: "happiness", stance: "Yes, The Middle" },
  "buddha-no-self": { topic: "mind", stance: "No", cluster: "same-you" },
  // socrates
  "socrates-know-nothing": { topic: "truth", stance: "Yes" },
  "socrates-no-one-errs-willingly": { topic: "right_wrong", stance: "Never On Purpose", cluster: "born-good" },
  "socrates-worse-to-do-wrong": { topic: "right_wrong", stance: "Yes, Much Worse" },
  "socrates-examined-life": { topic: "happiness", stance: "Yes" },
  // democritus
  "democritus-cut-forever": { topic: "mysteries", stance: "Yes, At Atoms", cluster: "made-of" },
  "democritus-colors": { topic: "truth", stance: "Only In Us" },
  "democritus-necessity": { topic: "freedom", stance: "Yes, Just Atoms", cluster: "free-will" },
  // plato
  "plato-ring-of-gyges": { topic: "right_wrong", stance: "Yes" },
  "plato-cave": { topic: "truth", stance: "Yes", cluster: "sure-real" },
  "plato-philosopher-kings": { topic: "fairness", stance: "Yes, The Wisest", cluster: "who-rules" },
  "plato-forms": { topic: "mysteries", stance: "Yes" },
  // diogenes
  "diogenes-little-stuff": { topic: "happiness", stance: "No", cluster: "stuff" },
  "diogenes-silly-rules": { topic: "fairness", stance: "No" },
  "diogenes-citizen-world": { topic: "fairness", stance: "Yes" },
  // aristotle
  "aristotle-habits": { topic: "right_wrong", stance: "Yes" },
  "aristotle-friendship": { topic: "happiness", stance: "Yes" },
  "aristotle-golden-mean": { topic: "happiness", stance: "Yes, The Middle" },
  "aristotle-purpose": { topic: "nature", stance: "Yes", cluster: "evolution" },
  // zhuangzi
  "zhuangzi-butterfly-dream": { topic: "truth", stance: "Can't Be Sure", cluster: "sure-real" },
  "zhuangzi-useless-tree": { topic: "happiness", stance: "Yes" },
  "zhuangzi-perspectives": { topic: "right_wrong", stance: "Often, Yes" },
  // pyrrho
  "pyrrho-stay-calm": { topic: "happiness", stance: "Yes" },
  "pyrrho-know-reality": { topic: "truth", stance: "No", cluster: "sure-real" },
  "pyrrho-suspend-judgment": { topic: "truth", stance: "Yes" },
  // epicurus
  "epicurus-simple-pleasures": { topic: "happiness", stance: "Simple Wins", cluster: "stuff" },
  "epicurus-friendship": { topic: "happiness", stance: "Yes" },
  "epicurus-pleasure-good": { topic: "happiness", stance: "Yes, Pleasure", cluster: "good-life" },
  // zeno of citium
  "zeno_of_citium-virtue-only": { topic: "happiness", stance: "Virtue First", cluster: "good-life" },
  "zeno_of_citium-emotions": { topic: "mind", stance: "Yes", cluster: "emotions" },
  "zeno_of_citium-nature-reason": { topic: "mysteries", stance: "Yes" },
  // marcus aurelius
  "marcus_aurelius-rude-people": { topic: "mind", stance: "Stay Calm", cluster: "emotions" },
  "marcus_aurelius-thoughts-upset": { topic: "mind", stance: "Our Thoughts", cluster: "emotions" },
  "marcus_aurelius-hive-bee": { topic: "right_wrong", stance: "Yes" },
  // plotinus
  "plotinus-inner-beauty": { topic: "happiness", stance: "Yes" },
  "plotinus-the-one": { topic: "mysteries", stance: "Yes, The One", cluster: "made-of" },
  "plotinus-look-within": { topic: "truth", stance: "Yes" },
  // augustine
  "augustine-pears": { topic: "right_wrong", stance: "Yes", cluster: "born-good" },
  "augustine-time": { topic: "mysteries", stance: "Only In Mind" },
  "augustine-evil-privation": { topic: "mysteries", stance: "Missing Goodness", cluster: "best-world" },
  // boethius
  "boethius-wheel-fortune": { topic: "happiness", stance: "Not True Happiness", cluster: "hard-times" },
  "boethius-false-goods": { topic: "happiness", stance: "No", cluster: "stuff" },
  "boethius-foreknowledge": { topic: "freedom", stance: "Yes, Still Free", cluster: "free-will" },
  // al-kindi
  "al_kindi-truth-any-source": { topic: "truth", stance: "Yes" },
  "al_kindi-dispelling-sorrow": { topic: "happiness", stance: "Yes" },
  "al_kindi-beginning": { topic: "mysteries", stance: "Yes" },
  // avicenna
  "avicenna-floating-man": { topic: "mind", stance: "Yes", cluster: "mind-body" },
  "avicenna-essence-existence": { topic: "truth", stance: "Yes" },
  "avicenna-necessary-existent": { topic: "mysteries", stance: "Yes", cluster: "god" },
  // anselm
  "anselm-faith-understanding": { topic: "mysteries", stance: "Yes" },
  "anselm-freedom": { topic: "freedom", stance: "Keep Doing Right", cluster: "what-freedom" },
  "anselm-ontological": { topic: "mysteries", stance: "Yes", cluster: "god" },
  // al-ghazali
  "al_ghazali-senses": { topic: "truth", stance: "Not Completely", cluster: "senses-or-reason" },
  "al_ghazali-blind-imitation": { topic: "truth", stance: "No" },
  "al_ghazali-causation": { topic: "truth", stance: "Just Together", cluster: "causes" },
  // averroes
  "averroes-truth-not-contradict": { topic: "mysteries", stance: "Yes" },
  "averroes-real-causes": { topic: "truth", stance: "Yes", cluster: "causes" },
  "averroes-one-intellect": { topic: "mind", stance: "Yes" },
  // maimonides
  "maimonides-charity-ladder": { topic: "right_wrong", stance: "Yes", cluster: "helping" },
  "maimonides-science-scripture": { topic: "mysteries", stance: "Yes" },
  "maimonides-negative-theology": { topic: "mysteries", stance: "Yes" },
  // thomas aquinas
  "thomas_aquinas-unjust-rules": { topic: "fairness", stance: "No" },
  "thomas_aquinas-natural-law": { topic: "right_wrong", stance: "Yes, By Reason", cluster: "feel-or-reason" },
  "thomas_aquinas-first-cause": { topic: "mysteries", stance: "Yes", cluster: "god" },
  // machiavelli
  "machiavelli-feared-loved": { topic: "fairness", stance: "Feared" },
  "machiavelli-republics": { topic: "fairness", stance: "Yes, The People", cluster: "who-rules" },
  "machiavelli-not-good": { topic: "right_wrong", stance: "Yes, If Needed", cluster: "best-results" },
  // montaigne
  "montaigne-change-mind": { topic: "mind", stance: "Yes, We Change", cluster: "same-you" },
  "montaigne-other-customs": { topic: "fairness", stance: "No" },
  "montaigne-what-do-i-know": { topic: "truth", stance: "I Doubt It", cluster: "sure-real" },
  // francis bacon
  "bacon-test-yourself": { topic: "nature", stance: "Yes, Test It", cluster: "how-science" },
  "bacon-knowledge-power": { topic: "nature", stance: "Yes" },
  "bacon-idols": { topic: "truth", stance: "Yes" },
  // hobbes
  "hobbes-playground": { topic: "fairness", stance: "No", cluster: "who-in-charge" },
  "hobbes-contract": { topic: "fairness", stance: "Yes", cluster: "who-in-charge" },
  "hobbes-born-selfish": { topic: "right_wrong", stance: "Mostly Selfish", cluster: "born-good" },
  // descartes
  "descartes-dreaming": { topic: "truth", stance: "Yes", cluster: "sure-real" },
  "descartes-start-over": { topic: "truth", stance: "Yes, Once" },
  "descartes-mind-body": { topic: "mind", stance: "Yes, Different", cluster: "mind-body" },
  "descartes-evil-demon": { topic: "truth", stance: "Yes, I Exist", cluster: "sure-real" },
  // pascal
  "pascal-quiet-room": { topic: "tech", stance: "Yes", cluster: "screens-life" },
  "pascal-heart-reasons": { topic: "truth", stance: "Yes" },
  "pascal-wager": { topic: "mysteries", stance: "Bet On God", cluster: "god" },
  // spinoza
  "spinoza-understand-anger": { topic: "mind", stance: "Yes", cluster: "emotions" },
  "spinoza-free-speech": { topic: "freedom", stance: "Yes", cluster: "free-speech" },
  "spinoza-god-nature": { topic: "mysteries", stance: "God Is Nature", cluster: "god" },
  // locke
  "locke-blank-page": { topic: "truth", stance: "Yes, Blank", cluster: "senses-or-reason" },
  "locke-property": { topic: "fairness", stance: "Yes, If Fair", cluster: "rich-poor" },
  "locke-replace-government": { topic: "fairness", stance: "Yes" },
  "locke-personal-identity": { topic: "mind", stance: "Yes, Memory", cluster: "same-you" },
  // leibniz
  "leibniz-reason-for-everything": { topic: "truth", stance: "Yes", cluster: "causes" },
  "leibniz-best-world": { topic: "mysteries", stance: "Yes", cluster: "best-world" },
  "leibniz-mill": { topic: "tech", stance: "No", cluster: "machines-think" },
  // berkeley
  "berkeley-tree-falls": { topic: "mysteries", stance: "Yes, God Sees" },
  "berkeley-red-apple": { topic: "truth", stance: "Only In Mind" },
  "berkeley-no-matter": { topic: "mysteries", stance: "No, Only Minds", cluster: "made-of" },
  // voltaire
  "voltaire-garden": { topic: "happiness", stance: "Yes" },
  "voltaire-optimism": { topic: "mysteries", stance: "Yes, Silly", cluster: "best-world" },
  "voltaire-tolerance": { topic: "freedom", stance: "Yes", cluster: "free-speech" },
  // hume
  "hume-sun-rise": { topic: "truth", stance: "No", cluster: "causes" },
  "hume-reason-passions": { topic: "right_wrong", stance: "Yes, Feelings", cluster: "feel-or-reason" },
  "hume-self": { topic: "mind", stance: "No", cluster: "same-you" },
  "hume-is-ought": { topic: "truth", stance: "No" },
  // rousseau
  "rousseau-born-good": { topic: "right_wrong", stance: "Born Good", cluster: "born-good" },
  "rousseau-property": { topic: "fairness", stance: "Yes", cluster: "rich-poor" },
  "rousseau-general-will": { topic: "fairness", stance: "Yes", cluster: "group-decisions" },
  // adam smith
  "smith-sympathy": { topic: "right_wrong", stance: "Yes", cluster: "born-good" },
  "smith-baker": { topic: "fairness", stance: "Often, Yes" },
  "smith-division-labour": { topic: "fairness", stance: "Yes, But" },
  // kant
  "kant-lie-murderer": { topic: "right_wrong", stance: "Never", cluster: "best-results" },
  "kant-everyone-did": { topic: "right_wrong", stance: "Yes" },
  "kant-people-tools": { topic: "right_wrong", stance: "Never Use People", cluster: "best-results" },
  "kant-mind-shapes-world": { topic: "truth", stance: "Mind Shapes It", cluster: "senses-or-reason" },
  // burke
  "burke-traditions": { topic: "fairness", stance: "Mostly, Yes" },
  "burke-fix-slowly": { topic: "fairness", stance: "Yes, Slowly" },
  "burke-sublime": { topic: "mind", stance: "Yes" },
  // paine
  "paine-born-rights": { topic: "fairness", stance: "Yes" },
  "paine-hereditary-rule": { topic: "fairness", stance: "No", cluster: "who-rules" },
  "paine-start-money": { topic: "fairness", stance: "Yes", cluster: "rich-poor" },
  // bentham
  "bentham-most-happiness": { topic: "right_wrong", stance: "Yes", cluster: "best-results" },
  "bentham-animals": { topic: "nature", stance: "Yes", cluster: "animals" },
  "bentham-measure-happiness": { topic: "happiness", stance: "Yes" },
  // wollstonecraft
  "wollstonecraft-same-education": { topic: "fairness", stance: "Yes" },
  "wollstonecraft-mind-not-looks": { topic: "fairness", stance: "Yes" },
  "wollstonecraft-rights-of-men": { topic: "fairness", stance: "Yes" },
  // hegel
  "hegel-recognition": { topic: "mind", stance: "Yes", cluster: "recognition" },
  "hegel-dialectic": { topic: "truth", stance: "Yes" },
  "hegel-history-freedom": { topic: "mysteries", stance: "Yes" },
  // schopenhauer
  "schopenhauer-wanting": { topic: "happiness", stance: "No", cluster: "stuff" },
  "schopenhauer-will": { topic: "freedom", stance: "It Just Happens", cluster: "free-will" },
  "schopenhauer-compassion": { topic: "right_wrong", stance: "Yes, Compassion", cluster: "feel-or-reason" },
  // emerson
  "emerson-trust-yourself": { topic: "freedom", stance: "Yes", cluster: "crowd" },
  "emerson-consistency": { topic: "mind", stance: "Yes" },
  "emerson-nature": { topic: "nature", stance: "Yes" },
  // feuerbach
  "feuerbach-what-you-eat": { topic: "mind", stance: "Yes" },
  "feuerbach-real-humans": { topic: "truth", stance: "Yes" },
  "feuerbach-projection": { topic: "mysteries", stance: "Yes", cluster: "god" },
  // mill
  "mill-harm": { topic: "freedom", stance: "Yes", cluster: "what-freedom" },
  "mill-free-speech": { topic: "freedom", stance: "Yes", cluster: "free-speech" },
  "mill-pleasures": { topic: "happiness", stance: "Higher Pleasures", cluster: "good-life" },
  // kierkegaard
  "kierkegaard-crowd": { topic: "freedom", stance: "Yes", cluster: "crowd" },
  "kierkegaard-anxiety": { topic: "freedom", stance: "Yes" },
  "kierkegaard-leap": { topic: "truth", stance: "Yes, Leap" },
  // thoreau
  "thoreau-less-stuff": { topic: "happiness", stance: "No", cluster: "stuff" },
  "thoreau-civil-disobedience": { topic: "fairness", stance: "Yes" },
  "thoreau-cost-of-life": { topic: "happiness", stance: "Yes" },
  // marx
  "marx-boring-work": { topic: "fairness", stance: "Yes" },
  "marx-fair-share": { topic: "fairness", stance: "No", cluster: "rich-poor" },
  "marx-material-history": { topic: "fairness", stance: "Yes" },
  // william james
  "william_james-habits": { topic: "mind", stance: "Yes" },
  "william_james-will-to-believe": { topic: "truth", stance: "Yes" },
  "william_james-truth-works": { topic: "truth", stance: "Yes" },
  // nietzsche
  "nietzsche-hard-times": { topic: "happiness", stance: "Yes", cluster: "hard-times" },
  "nietzsche-follow-crowd": { topic: "freedom", stance: "Make Your Own", cluster: "crowd" },
  "nietzsche-perspectives": { topic: "truth", stance: "Only Perspectives", cluster: "relative-truth" },
  "nietzsche-eternal-return": { topic: "happiness", stance: "Love Your Fate" },
  // saussure
  "saussure-why-dog": { topic: "truth", stance: "No", cluster: "word-meaning" },
  "saussure-difference": { topic: "truth", stance: "Yes", cluster: "word-meaning" },
  "saussure-language-shapes-thought": { topic: "truth", stance: "Yes" },
  // bergson
  "bergson-laughter": { topic: "mind", stance: "Yes" },
  "bergson-time": { topic: "mysteries", stance: "Felt Time" },
  "bergson-elan-vital": { topic: "nature", stance: "Yes", cluster: "evolution" },
  // dewey
  "dewey-learn-by-doing": { topic: "truth", stance: "Yes" },
  "dewey-school-democracy": { topic: "fairness", stance: "Yes" },
  "dewey-ideas-tools": { topic: "truth", stance: "Yes" },
  // whitehead
  "whitehead-few-ideas": { topic: "truth", stance: "Yes" },
  "whitehead-process": { topic: "mysteries", stance: "Yes", cluster: "change-real" },
  "whitehead-misplaced-concreteness": { topic: "nature", stance: "Yes" },
  // max weber
  "max_weber-rules": { topic: "fairness", stance: "Both" },
  "max_weber-protestant-ethic": { topic: "fairness", stance: "Yes" },
  "max_weber-intentions-results": { topic: "right_wrong", stance: "Results Matter", cluster: "best-results" },
  // ortega y gasset
  "ortega_y_gasset-circumstance": { topic: "freedom", stance: "Yes" },
  "ortega_y_gasset-masses": { topic: "freedom", stance: "Yes", cluster: "crowd" },
  "ortega_y_gasset-perspective": { topic: "truth", stance: "Only Part", cluster: "relative-truth" },
  // ernst bloch
  "ernst_bloch-daydreams": { topic: "mind", stance: "No" },
  "ernst_bloch-learn-hope": { topic: "happiness", stance: "Yes" },
  "ernst_bloch-not-yet": { topic: "mysteries", stance: "Yes" },
  // walter lippmann
  "walter_lippmann-stereotypes": { topic: "mind", stance: "Yes" },
  "walter_lippmann-pictures-in-head": { topic: "tech", stance: "Just A Picture", cluster: "news" },
  "walter_lippmann-experts": { topic: "fairness", stance: "No, Need Experts", cluster: "who-rules" },
  // wittgenstein
  "wittgenstein-games": { topic: "truth", stance: "No" },
  "wittgenstein-meaning-use": { topic: "truth", stance: "How It's Used", cluster: "word-meaning" },
  "wittgenstein-private-language": { topic: "truth", stance: "No" },
  // heidegger
  "heidegger-broken-tools": { topic: "tech", stance: "Yes" },
  "heidegger-the-they": { topic: "freedom", stance: "Yes", cluster: "crowd" },
  "heidegger-technology": { topic: "tech", stance: "Yes" },
  // gramsci
  "gramsci-everyone-philosopher": { topic: "truth", stance: "Yes" },
  "gramsci-common-sense": { topic: "fairness", stance: "From Somewhere" },
  "gramsci-hegemony": { topic: "fairness", stance: "Yes" },
  // walter benjamin
  "walter_benjamin-copy-original": { topic: "tech", stance: "Not Quite" },
  "walter_benjamin-storytelling": { topic: "tech", stance: "Yes" },
  "walter_benjamin-history": { topic: "fairness", stance: "Yes" },
  // horkheimer
  "horkheimer-clever-wise": { topic: "truth", stance: "No" },
  "horkheimer-critical-theory": { topic: "fairness", stance: "Yes" },
  "horkheimer-enlightenment": { topic: "freedom", stance: "Yes" },
  // marcuse
  "marcuse-false-needs": { topic: "tech", stance: "Yes", cluster: "ads" },
  "marcuse-feel-free": { topic: "freedom", stance: "Yes", cluster: "what-freedom" },
  "marcuse-art": { topic: "freedom", stance: "Yes" },
  // hayek
  "hayek-spontaneous-order": { topic: "fairness", stance: "Yes", cluster: "who-in-charge" },
  "hayek-prices-knowledge": { topic: "fairness", stance: "Yes" },
  "hayek-planning-freedom": { topic: "fairness", stance: "Yes" },
  // erich fromm
  "erich_fromm-love-art": { topic: "happiness", stance: "Yes" },
  "erich_fromm-have-be": { topic: "happiness", stance: "Being Wins", cluster: "stuff" },
  "erich_fromm-escape-freedom": { topic: "freedom", stance: "Yes" },
  // nishitani
  "nishitani-self": { topic: "mind", stance: "Like A Wave", cluster: "same-you" },
  "nishitani-science": { topic: "nature", stance: "No" },
  "nishitani-emptiness": { topic: "mysteries", stance: "Go Deeper", cluster: "meaning" },
  // popper
  "popper-swans": { topic: "nature", stance: "No", cluster: "how-science" },
  "popper-falsifiable": { topic: "nature", stance: "Yes", cluster: "how-science" },
  "popper-tolerance": { topic: "freedom", stance: "Not Without Limits", cluster: "free-speech" },
  // adorno
  "adorno-same-songs": { topic: "tech", stance: "Yes" },
  "adorno-entertainment": { topic: "tech", stance: "Yes", cluster: "screens-life" },
  "adorno-difficult-art": { topic: "mind", stance: "Yes" },
  // ayn rand
  "ayn_rand-for-yourself": { topic: "right_wrong", stance: "No" },
  "ayn_rand-helping": { topic: "right_wrong", stance: "No, Never Forced", cluster: "helping" },
  "ayn_rand-reality": { topic: "truth", stance: "Yes", cluster: "relative-truth" },
  // sartre
  "sartre-no-choice": { topic: "freedom", stance: "Almost Never", cluster: "free-will" },
  "sartre-existence-essence": { topic: "freedom", stance: "You Make Yourself" },
  "sartre-choose-for-all": { topic: "right_wrong", stance: "Yes" },
  "sartre-the-look": { topic: "mind", stance: "Yes", cluster: "recognition" },
  // hannah arendt
  "hannah_arendt-stop-thinking": { topic: "right_wrong", stance: "Yes" },
  "hannah_arendt-new-beginnings": { topic: "freedom", stance: "Yes" },
  "hannah_arendt-freedom-together": { topic: "freedom", stance: "Yes", cluster: "what-freedom" },
  // simone de beauvoir
  "simone_de_beauvoir-become": { topic: "fairness", stance: "Yes, Mostly Learned" },
  "simone_de_beauvoir-others-freedom": { topic: "freedom", stance: "No", cluster: "what-freedom" },
  "simone_de_beauvoir-the-other": { topic: "fairness", stance: "Yes" },
  // levi-strauss
  "levi_strauss-other-minds": { topic: "fairness", stance: "No" },
  "levi_strauss-myth-patterns": { topic: "mind", stance: "Yes" },
  "levi_strauss-ranking-cultures": { topic: "fairness", stance: "No" },
  // simone weil
  "simone_weil-attention-kindness": { topic: "right_wrong", stance: "Yes" },
  "simone_weil-schoolwork": { topic: "truth", stance: "Yes" },
  "simone_weil-duties-rights": { topic: "fairness", stance: "Yes, Duties First" },
  // isaiah berlin
  "isaiah_berlin-values-clash": { topic: "right_wrong", stance: "Yes" },
  "isaiah_berlin-two-liberties": { topic: "freedom", stance: "Mainly Left Alone", cluster: "what-freedom" },
  "isaiah_berlin-perfect-society": { topic: "fairness", stance: "No" },
  // marshall mcluhan
  "marshall_mcluhan-medium-message": { topic: "tech", stance: "Yes" },
  "marshall_mcluhan-tech-thinking": { topic: "tech", stance: "Yes" },
  "marshall_mcluhan-global-village": { topic: "tech", stance: "Yes" },
  // albert camus
  "albert_camus-happy-sisyphus": { topic: "happiness", stance: "Yes", cluster: "hard-times" },
  "albert_camus-meaning": { topic: "mysteries", stance: "Yes", cluster: "meaning" },
  "albert_camus-help-plague": { topic: "right_wrong", stance: "Yes", cluster: "helping" },
  "albert_camus-ends-means": { topic: "right_wrong", stance: "No", cluster: "best-results" },
  // roland barthes
  "roland_barthes-toys": { topic: "tech", stance: "Yes" },
  "roland_barthes-myths": { topic: "tech", stance: "Yes", cluster: "ads" },
  "roland_barthes-death-author": { topic: "truth", stance: "The Reader", cluster: "word-meaning" },
  // alan watts
  "alan_watts-present-moment": { topic: "happiness", stance: "Yes" },
  "alan_watts-wave-ocean": { topic: "mind", stance: "Part Of It" },
  "alan_watts-backwards-effort": { topic: "happiness", stance: "Yes" },
  // paulo freire
  "paulo_freire-students-decide": { topic: "truth", stance: "Yes" },
  "paulo_freire-banking": { topic: "truth", stance: "Too Often" },
  "paulo_freire-read-world": { topic: "truth", stance: "Yes" },
  // john rawls
  "john_rawls-veil": { topic: "fairness", stance: "Yes" },
  "john_rawls-born-lucky": { topic: "fairness", stance: "No", cluster: "rich-poor" },
  "john_rawls-difference-principle": { topic: "fairness", stance: "Yes", cluster: "rich-poor" },
  "john_rawls-liberty-first": { topic: "right_wrong", stance: "No", cluster: "best-results" },
  // lyotard
  "jean_francois_lyotard-language-games": { topic: "truth", stance: "Yes" },
  "jean_francois_lyotard-grand-narratives": { topic: "mysteries", stance: "No" },
  "jean_francois_lyotard-dissent": { topic: "fairness", stance: "Protect Disagreement", cluster: "group-decisions" },
  // deleuze
  "gilles_deleuze-create-concepts": { topic: "truth", stance: "Yes" },
  "gilles_deleuze-rhizome": { topic: "truth", stance: "Like A Web" },
  "gilles_deleuze-becoming": { topic: "mysteries", stance: "Constant Change", cluster: "change-real" },
  // foucault
  "michel_foucault-being-watched": { topic: "fairness", stance: "Yes" },
  "michel_foucault-normal": { topic: "fairness", stance: "People Decide It" },
  "michel_foucault-power-knowledge": { topic: "fairness", stance: "Yes" },
  // chomsky
  "noam_chomsky-born-language": { topic: "truth", stance: "Yes, Built In", cluster: "senses-or-reason" },
  "noam_chomsky-colorless-green": { topic: "truth", stance: "Yes" },
  "noam_chomsky-media-filters": { topic: "tech", stance: "Yes", cluster: "news" },
  // habermas
  "jurgen_habermas-best-argument": { topic: "fairness", stance: "Yes", cluster: "group-decisions" },
  "jurgen_habermas-rule-agree": { topic: "fairness", stance: "Yes", cluster: "group-decisions" },
  "jurgen_habermas-public-sphere": { topic: "fairness", stance: "Yes" },
  // macintyre
  "alasdair_macintyre-chess-candy": { topic: "happiness", stance: "Yes" },
  "alasdair_macintyre-life-story": { topic: "mysteries", stance: "Yes", cluster: "meaning" },
  "alasdair_macintyre-lost-good-life": { topic: "happiness", stance: "Yes" },
  // baudrillard
  "jean_baudrillard-buy-meaning": { topic: "tech", stance: "What They Say", cluster: "ads" },
  "jean_baudrillard-copy-realer": { topic: "tech", stance: "Yes" },
  "jean_baudrillard-simulation": { topic: "tech", stance: "Yes" },
  // derrida
  "jacques_derrida-word-alone": { topic: "truth", stance: "No", cluster: "word-meaning" },
  "jacques_derrida-opposites": { topic: "truth", stance: "Yes" },
  "jacques_derrida-final-meaning": { topic: "truth", stance: "No", cluster: "word-meaning" },
  // debord
  "guy_debord-watch-or-live": { topic: "tech", stance: "Live It", cluster: "screens-life" },
  "guy_debord-derive": { topic: "happiness", stance: "Yes" },
  "guy_debord-spectacle": { topic: "tech", stance: "Yes", cluster: "screens-life" },
  // charles taylor
  "charles_taylor-recognition": { topic: "mind", stance: "Yes", cluster: "recognition" },
  "charles_taylor-true-self": { topic: "freedom", stance: "Yes, But", cluster: "crowd" },
  "charles_taylor-community": { topic: "freedom", stance: "Community First" },
  // rorty
  "richard_rorty-cruelty": { topic: "right_wrong", stance: "Yes" },
  "richard_rorty-words-tools": { topic: "truth", stance: "Like Tools", cluster: "word-meaning" },
  "richard_rorty-truth": { topic: "truth", stance: "What We Justify", cluster: "relative-truth" },
  // searle
  "john_searle-chatbot-understand": { topic: "tech", stance: "No", cluster: "machines-think" },
  "john_searle-money-real": { topic: "fairness", stance: "Yes" },
  "john_searle-chinese-room": { topic: "tech", stance: "No", cluster: "machines-think" },
  // sontag
  "susan_sontag-photos-trip": { topic: "tech", stance: "Not Really", cluster: "screens-life" },
  "susan_sontag-news-photos": { topic: "tech", stance: "Not Automatically", cluster: "news" },
  "susan_sontag-against-interpretation": { topic: "mind", stance: "Yes, Feel First" },
  // gilligan
  "carol_gilligan-care-rules": { topic: "right_wrong", stance: "Yes, Care Counts", cluster: "feel-or-reason" },
  "carol_gilligan-boys-only": { topic: "fairness", stance: "No" },
  "carol_gilligan-justice-care": { topic: "right_wrong", stance: "Yes, Both" },
  // nozick
  "robert_nozick-experience-machine": { topic: "happiness", stance: "No", cluster: "good-life" },
  "robert_nozick-wilt-chamberlain": { topic: "fairness", stance: "Fair If Free", cluster: "rich-poor" },
  "robert_nozick-minimal-state": { topic: "fairness", stance: "Yes", cluster: "who-in-charge" },
  // agamben
  "giorgio_agamben-freedom-safety": { topic: "fairness", stance: "Be Very Careful", cluster: "who-in-charge" },
  "giorgio_agamben-state-of-exception": { topic: "fairness", stance: "Very Wary", cluster: "who-in-charge" },
  "giorgio_agamben-bare-life": { topic: "happiness", stance: "No" },
  // dennett
  "daniel_dennett-mindless-steps": { topic: "nature", stance: "Yes", cluster: "evolution" },
  "daniel_dennett-free-will": { topic: "freedom", stance: "Yes", cluster: "free-will" },
  "daniel_dennett-cartesian-theater": { topic: "mind", stance: "No", cluster: "mind-body" },
  // singer
  "peter_singer-drowning-child": { topic: "right_wrong", stance: "Yes", cluster: "helping" },
  "peter_singer-animal-feelings": { topic: "nature", stance: "Yes", cluster: "animals" },
  "peter_singer-giving": { topic: "right_wrong", stance: "Yes", cluster: "helping" },
  "peter_singer-effective-giving": { topic: "right_wrong", stance: "Yes" },
  // latour
  "bruno_latour-speed-bump": { topic: "tech", stance: "Yes" },
  "bruno_latour-lab-science": { topic: "nature", stance: "By Teamwork", cluster: "how-science" },
  "bruno_latour-nature-society": { topic: "nature", stance: "Yes" },
  // nussbaum
  "martha_nussbaum-smart-emotions": { topic: "mind", stance: "Smart", cluster: "emotions" },
  "martha_nussbaum-capabilities": { topic: "fairness", stance: "Real Chances" },
  "martha_nussbaum-stories": { topic: "right_wrong", stance: "Yes" },
  // sloterdijk
  "peter_sloterdijk-practice": { topic: "mind", stance: "Yes" },
  "peter_sloterdijk-cynical-reason": { topic: "right_wrong", stance: "No" },
  "peter_sloterdijk-spheres": { topic: "fairness", stance: "Yes" },
  // zizek
  "slavoj_zizek-good-shopping": { topic: "tech", stance: "Be Suspicious", cluster: "ads" },
  "slavoj_zizek-ideology": { topic: "fairness", stance: "Yes" },
  "slavoj_zizek-just-think": { topic: "truth", stance: "Yes" },
  // sandel
  "michael_sandel-pay-to-read": { topic: "fairness", stance: "Probably Not" },
  "michael_sandel-merit": { topic: "fairness", stance: "Not All", cluster: "rich-poor" },
  "michael_sandel-perfection": { topic: "tech", stance: "No" },
  // byung-chul han
  "byung_chul_han-boredom-phone": { topic: "tech", stance: "No", cluster: "screens-life" },
  "byung_chul_han-burnout": { topic: "freedom", stance: "No", cluster: "what-freedom" },
  "byung_chul_han-transparency": { topic: "tech", stance: "No" },
  // bostrom
  "nick_bostrom-simulation": { topic: "truth", stance: "Maybe", cluster: "sure-real" },
  "nick_bostrom-ai-risk": { topic: "tech", stance: "Yes" },
  "nick_bostrom-existential-risk": { topic: "tech", stance: "Yes" },
  // goff
  "philip_goff-chocolate": { topic: "mind", stance: "No", cluster: "mind-body" },
  "philip_goff-galileos-error": { topic: "nature", stance: "Yes" },
  "philip_goff-panpsychism": { topic: "mysteries", stance: "I Think So", cluster: "made-of" },
};

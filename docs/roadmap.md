# Roadmap

Open ideas and next steps.

## Feedback from Elia (2026-12-13)
Nathan agrees with every point.
- [ ] Overall goal of the game is not yet clear (Nathan): needs more thought
- [ ] Short intro or "About this project" page: what you can do and what the goal is
- [ ] More context per question: what exactly is meant (e.g. "Limit immigration" is unclear) and background facts for those who want to read up
- [ ] Survey countries are mixed (US for some topics, CH for others) without saying why: explain or harmonise
- [ ] A summary of your answers so far, a kind of goal. The growing, coloured bubbles are a start, but a better overview is missing
  - One idea: a smartspider of your answers, like smartvote but for your worldview
- [ ] Replace Yes/No on pro and con reasons with "Agree / Disagree" or "Convincing / Not convincing"
- [ ] Open question: should players see the reasons first and then decide on the question? Elia finds that more natural than deciding first

## Evidence for empirical cards
- [ ] Back empirical cards with scientific literature
- [ ] Allow papers that support or contradict a card
  - Open question: are papers their own cards, or attachments to an existing card?
- [ ] Future: an LLM or research assistant writes a short literature review with references for each card
- [x] First info texts ("What scientists say" / "What philosophers say") with sources for the 6 worked-out topics (death penalty, assisted dying, cannabis, basic income, eating meat, having children). Stored in `evidence` of each card, `human_reviewed` stays false
- [ ] Approve and reject function for info texts, plus a comment field to suggest improvements
- [ ] Upper limit for the length of info texts (e.g. 50 words)

## Scope of applicability
- [ ] Make explicit what a card applies to (scope, generalizability, representativeness)
  - Example: "Suffering is bad". For humans? Animals? Non-human animals?
  - Open question: split into separate sub-cards per scope, or give a card a scope field?

## Educational layer
- [ ] Teach philosophical terms along the way (e.g. relativism, moral realism)
- [ ] Connect game mechanics to theories of truth:
  - Correspondence theory: science literature reviews that back claim cards
  - Coherence theory: checking the consistency of a worldview (mismatches)
  - Consensus / discourse theory (Habermas, deliberative discourse ethics), maybe also pragmatism: interacting with others
    - Show surveys: how many people agree with a card
    - Comment function on cards (see Comments)
    - Real pragmatism needs people to talk to each other: comment button, or better, having to discuss a dilemma or a disagreement with friends

## Mismatches
- [x] Only one kind of mismatch. It is triggered when all of these hold: (1) the player answered the verdict card of an act; (2) the player has judged every reason (claim and value) of that act; (3) at least one accepted reason points against the verdict and no accepted reason points for it. Reasons on both sides are not a mismatch: the verdict already shows how the player weighs them
- [ ] Mismatch screen, light and funny (no red). A mismatch only appears once every reason is judged, so the options are: change an answer (the verdict or a reason); "I have a reason you don't have" (free text, also shows gaps in the argument tree)
- [ ] Show the implicit weighing as text, e.g. "You weigh the freedom to fly more than the damage to nature"
- [x] Drop trade-off cards and `Outweighs` entirely (2026-12-06): right = good features only, wrong = bad features only, both sides = open

## Daily spotlight (later)
- [x] For now no spotlight framing: the game starts with one intro topic ("Share your worldview", verdict, survey number, its reasons), then free swiping. The daily spotlight stays an idea for later
- [ ] Each day has a spotlight topic, the same for everyone
  - Start screen: "What do you think about the death penalty?" and "Press any button to start, or swipe left or right"
  - Main question first (e.g. "Allow the death penalty"), the player swipes
  - Next screen: "80% think like you" or "Only 13% think like you"
  - Next card: "Your friend X believes otherwise. Talk to them, and be nice about it 😉". Without friends: "Add a friend to see what they said"
  - Next screen: "Which reasons for it are the best?", then the topic is explored from different angles (its reasons)
  - Button "Skip daily spotlight"
  - Open question: how to design these in-between screens (e.g. as a layer over the card stack)
- [ ] Choose spotlight topics that are as divided as possible (close to 50/50): like in "would you rather" questions, it is most fun when there is NO agreement
- [ ] Later, needs a community: delay the reveal. "See tomorrow what other people voted", since everyone needs time to answer
  - Open question: which screen opens the next day? Yesterday's result first, then today's spotlight? What is most engaging?
  - Idea: one result card that fades in step by step. First repeat the question ("Death penalty: yes or no?"), then "x% see it like you" (big), then "Your estimate: y%" (small)
  - Show one bar over all 100% (Yes / Undecided / No). The headline "x% see it like you" is based on everyone
- [ ] Later, needs a community: friend notifications, e.g. "Lena answered yesterday's spotlight, differently than you". Curiosity pulls you back

## Card detail view
- [ ] Opening a card shows, without overloading the view:
  - Directly visible: % of players who agree
  - Behind small icons: what the player believes about it and which reasons support it; what others believe; which cards it links to; what science or philosophy says; comments
  - The comment icon opens a comment window for community engagement

## Mini-games
- [ ] Guess the crowd: guess what percentage agrees with a card before seeing it. Points for the tag "People reader" (Menschenkenner)
  - The guess is entered with a slider
- [ ] Steelman: pick the strongest reason for the side you rejected. Points for the tag "Bridge builder"

## Game goals (tied to theories of truth)
- [ ] Coherence: make a cloud tension-free (no mismatches left in a topic)
- [ ] Correspondence: challenge yourself, read up on a card (literature review), be scientist-minded
- [ ] Discourse ethics / pragmatism: engage with the community (comments, friends, discussing disagreements)
- [ ] Open question: are these goals enough to keep players engaged, or does the game need a stronger driver?

## Competitive and cooperative mode (future)
- [ ] Build a worldview as a team: players play cards, compete or find consensus
- [ ] Groups in the app, e.g. school classes or friend groups (like WhatsApp groups), with group results ("7 of 22 in your class think like you")

## Philosophical tools (future)
- [ ] Thought experiments to bring out logical differences
- [ ] Analogies

## Tone
- [ ] The game should carry some humour and irony. It should provoke thinking more than lecture.
- [ ] Fun mechanics: unexpected titles that describe *what* you think (e.g. "Logic nerd with a messiah complex"), ironic gotchas at contradictions, and badges that reward *how* you think (changed your mind after a study, resolved three contradictions, read five literature reviews)

## Content
- [ ] MASSIVELY expand the current argument tree and cards to cover all kinds of topics
- [ ] Use [smartvote](https://www.smartvote.ch) and the [2020s Political Compass](https://britmonkey.com/2020s-political-compass/) as inspiration for further questions
- [ ] Go through psychology and philosophy topics more thoroughly
- [ ] Every conclusion needs at least one pro and one contra argument, ideally several
- [ ] Optional country-specific card packages, e.g. Switzerland: joining the EU and neutrality, the Röstigraben and the unity of the language regions, etc.
- [ ] Work out a few topics really deeply
- [ ] Quality review of all cards: they should be truly legitimate positions and not seem very trivial
  - Trivial cards stay in the game, since they play an important role in the background logic, but they should not bother players (see "Don't ask trivial premises" below)
- [ ] Phrase normative premises as general principles plus their application, instead of clunky topic-specific values. Example: "People who would accept an organ also being willing to give one is good" becomes the principle "What you are willing to take, you should be willing to give" applied to organ donation. Logic: the principle is a general value card in `taxonomy.json` (`Includes(take_and_give_alike, organ_reciprocity)`), and the existing rule "a value of a general kind carries over to every special kind" derives the topic premise; z3 stays finite. Effort: small per card (taxonomy entry + rewording), the work is finding good principles
  - Principles must be human-verified
  - Principles are defaults, not strict rules: accepting one must not force every application. A player may say No to a specific application without a mismatch. Note: today `valueOf` lets an inherited Yes win over a direct No; for this the direct answer must win
  - First 4 principles done (2026-12-06, `data/principles.json`, need Nathan's review): take/give (organ donation), ending a human life (abortion, death penalty, assisted dying), unequal treatment for unchosen traits (origin, race), the state deciding for people (food tax, social media ban). Open: show when a player deviates from an accepted principle? Find more principles

## Card selection while swiping
- [ ] Do we really want to sample cards at random? Probably better: ask more where the user is interested
- [ ] Start with things everyone has an opinion on, not with abstract philosophy
- [ ] Cluster topics: in the first 20 to 30 swipes, explore only 3 to 4 topics, so reasons for an act get explored before a mismatch is shown
- [ ] Topic handling, open question: should several cards on the same topic come in a row, or should the start explore more varied topics? Idea: start varied with the main questions of many topics, then go deeper in blocks of 3 to 5 cards where the player shows interest
- [ ] Later, once we have player data: use it to improve the card selection process
- [x] Don't ask trivial premises: ask the contested premise (e.g. P1, C1) and accept the trivial one (e.g. P2) implicitly, as people do in everyday arguments
  - Done with a manual `trivial` field on 64 value cards (2026-12-04)
  - Later: an LLM estimate of how trivial a card is (near-universal agreement or not)
  - Later, from player data: prefer cards where answers are close to 50/50 (most disagreement)

## Strength slider (later)
- [ ] Yes/No may be too strong: label the buttons "Yes / leaning yes" and "No / leaning no" so players with only a slight tendency can answer too
- [ ] When a player opens a card in the worldview view (not while swiping), show a slider for how strongly they agree or how much it matters to them
  - Open question: one slider from -10 (strong No) to 10 (strong Yes), since Yes and No are encoded in the same card, or two sliders (agreement and importance)?
  - Applies to every card: questions, reasons, values and facts. The slider asks "How dear is this to me?"
  - Normative cards (values, verdicts): how strong the agreement is. Empirical cards (facts, claims): how important it is to the player

## Ontology
- [ ] Are trade-off and should (verdict) cards really cards? Or are they a different kind of object in the worldview, e.g. the weights and the tilt of a scale per act? Clarify what is a card (something you swipe) and what is structure (what the worldview is made of)

## Review
- [ ] Every card has a field `human_reviewed` (currently false everywhere). Go through all cards and set it to true once approved
- [ ] Hidden review mode via `?review` in the URL: every card (statement and info text) gets Approve, Reject and a comment field. Stored in Supabase (comes anyway for the friends test). Can later become player feedback. Until then: screenshots with short notes
- [ ] Maybe start versioning cards, and record for each version who human-verified it (e.g. reviewer and date instead of the bare `human_reviewed` flag)
- [ ] Players can give feedback on single cards

## Platform
- [ ] Swiping only really makes sense on a phone. Think about mobile vs desktop: what does the desktop version look like?
- [x] Create a git repository
- [ ] Set up web hosting: first Supabase (EU region, Frankfurt) for a test with friends, chosen because it moves easily to Infomaniak later; then Infomaniak and an own domain (see [setup.md](setup.md))
- [ ] Bot protection once Supabase is live (not needed for the friends test, the link stays private). No captcha, it bothers real players:
  - Invisible bot check that a real browser is playing (e.g. Cloudflare Turnstile, free, works with Supabase)
  - Plausibility filter: answers faster than half a second or hundreds of swipes in a row don't count for the percentages
  - Write limits per anonymous ID (Supabase row level security and rate limits)

## Deeper layers per card (later)
- [ ] Tap a reason to "explore" or "challenge" it: claims show a summary of the literature review, values show background from philosophy or political science (e.g. typical left or right core values)
- [ ] Opening a card also shows its philosophical context and quotes from philosophers who held or rejected it, from the Greeks to Kant to Chomsky

## Info button
- [ ] Add an info button to the game that explains the basics, e.g. the difference between claim and value: descriptive vs. normative (how something is vs. how something should be; also known from business analytics and economics)
  - Claims are not necessarily easier to answer. Some can be settled by science, many are extremely hard even for science, and some cannot be answered by science at all. Example: "A state putting its own citizens first is an expression of loyalty" is descriptive, but its factuality is hard to assess
  - "Value" does not mean purely subjective. Moral realism (common, though heavily disputed) holds that normative statements can be true or false. Whether or not it is right, values should not be dismissed as merely subjective: there is a spectrum between pure subjectivism and moral realism. Example: "You should not torture children for no reason" is so universally shared that it deserves to count as true, or at least as more than subjective

## Points (from Ideensammlung)
- [ ] Logic points: resolving mismatches, pressing "Explore reasons", swiping reasons and premises
- [ ] Science points: reading literature reviews on claim cards
- [ ] Philosopher points: exploring value cards
- [ ] Curiosity points: swiping or exploring a lot (to be determined)
- [ ] Humility points: pressing "Skip" (I don't know)

## More ideas (from Ideensammlung)
- [ ] Action "Challenge" a card: criticise it or show its weaknesses
- [ ] "What do others think?": show survey data or this game's data on every card ("62% believe this")
  - Decision: until further notice, survey data is the main source for percentages, since there is no community yet. Show the game's own numbers only above a minimum sample (e.g. 50 answers)
- [ ] New spotlights for people who swim against the stream: "You are one of only 15% who believe spanking children is okay"
- [ ] Ironic titles in the profile, e.g. "modest utilitarian" or "empirically strong, but incoherent"
- [ ] Later: a physical card game as a spin-off (parties, workshops)
- [ ] Open source, forum and community


## Comments (later)
- [ ] Future idea (not urgent): small icons on the swipe card, a lightbulb that opens "What scientists/philosophers say" and a speech bubble that jumps to the comments. Careful not to overload the swipe card
- [ ] Later: show on each card how others voted, as a playful thumbs up / thumbs down display instead of another bar chart
- [ ] Comment function: logged-in players can comment on single cards, and others see the comments
  - Login via Google (or Apple) sign-in to make it faster. Note: Google is a US company, mention it in the privacy policy (see [setup.md](setup.md))
  - Annina helps Nathan with login security

## Worldview Wrapped (later)
- [ ] Something shareable like Spotify Wrapped: highlights of your unpopular opinions, friends with other opinions, your most dear topics, etc.

## Sharing and feedback
- [ ] Add friends: compare worldviews and see where you agree or clash
- [ ] Find a place to share the game and get community feedback, e.g. itch.io or Reddit
- [ ] Use GitHub as a community for developing the game together (issues, pull requests, card contributions)

## Tech stack
- [ ] Decide when to switch the game UI from plain HTML/JS to React. Data (JSON cards) and logic (actState, mismatch detection, Python checker) stay; only the UI (~400 lines) is rewritten, roughly 1 to 3 days. Switch at the latest when login, multiplayer or several developers come in; the later, the more expensive
- [ ] App: first as a Progressive Web App (install from the browser onto the home screen, no store); later wrap it with Capacitor for the App Store and Google Play. React Native only if a truly native app is wanted

## Info page
- [ ] Nathan may later write a section on the three ways to test a view (correspondence, coherence and pragmatist ideas of truth). Removed from the Info page on 2026-12-06; the old text for reference:
  > **Three ways to test a view.** Does it match the facts? *What scientists say* shows the current research. Does it fit with your other views? Mismatches show where your answers pull against each other. Does it hold up with other people? *What others think* and the discussions let you compare and argue. Philosophers call these the correspondence, coherence and pragmatist ideas of truth.

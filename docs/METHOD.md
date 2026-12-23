# Method, written before anyone took part

Fixed on 23 December 2026, protocol version 1. If anything below changes, the version number changes and old and new results are kept apart.

## Question

After studying words with a cue (a place on the screen, a tune, or a smell), does bringing that cue back during recall help people remember the words studied with it?

## One visit

| Step | Length |
| --- | --- |
| Study 16 words in groups of 2, 4 or 8. Each group has its own cue. | 3.5 s a word, plus 2.5 s before each group (12 s for smells) |
| True or false sums | 20 s |
| Type every word you remember, in any order | 60 s |

Three rounds, in random order:

* **Cue.** Groups are paired in study order. For each pair, a fair coin picks the one whose cue comes back at recall. Returning cues take turns, 15 seconds each.
* **Control.** Cues at study, none at recall.
* **Plain.** No cues at all. The screen is grey, or there is silence, or no cup.

With two smells instead of four there is no control round.

While studying, people tap "Nasty" or "Nice" for each word. Those taps are not saved.

Words per cue: the first two visits with a kind of cue use 2 and 4, in random order. The third uses 8. Smells always use 8, because a session has two cues a round.

## Words

634 common nouns for things you can picture. No list holds two words that are one typo apart or close in meaning. The groups of a session are matched on length, syllables, familiarity and topic by swapping words until the groups balance. A person sees no word twice in 13 visits.

## The coin

All choices come from one random seed, made in the visitor's browser when the visit starts. A SHA-256 fingerprint of the seed is shown before the first word and the seed itself afterwards. The coin has a random stream of its own. Anyone can deal the visit again from the seed and check it.

## Marking

Code marks the typing. It accepts a missing or swapped letter, a plural, or a spelling that sounds the same, unless what was typed is a different real thing. It does not know which words had their cue back. On the 282 typed lists shared by Vaknin and others (2023), it agrees with their marks to within 0.15 words a list on average.

## Main result

Words recalled whose cue came back, minus words recalled whose cue stayed away, inside the cue round. Each kind of cue is judged on its own.

* **The bet.** If cues do nothing, the coin cannot have changed what anyone recalled, so within a pair the better group is equally likely to be either one. We bet against that with an amount that starts at 1. If cues do nothing, the chance that it ever reaches 100 is at most 1 in 100, no matter how often anyone looks. **Reaching 100 counts as evidence that cues help.** The same bet is run the other way round.
* **The size.** A hierarchical logistic model gives extra words per 100, with a 95% interval, and lets people differ in memory and in how much cues help them.
* **No real difference** means less than 3 words in 100 either way. We say cues make no real difference when 95% of the model's belief is inside that range.

Secondary results, reported as such: words per cue; control minus plain; uncued minus control (does a returning cue get in the way of other words?).

## Visits left out of the totals

Decided from the record alone, without looking at the result. They stay in the open data.

* The visitor says they wrote words down.
* The page was hidden for more than 5 seconds while words were shown or recalled.
* Fewer than 2 sums answered in a round, or fewer than 60% right.
* Nothing typed in one of the rounds.

## Known weaknesses

* People choose to take part, know what is being tested, and may type more eagerly when a cue returns. The coin protects the comparison between words, not the eagerness.
* A returning cue takes attention. Words without their cue may suffer for that reason alone. That is what the control round is for.
* A picture on a screen is a weak kind of place.
* Smell sessions rely on the visitor's cups and timing.
* Submitting is voluntary, so visits with a pleasing result may be sent more often. This can bias the totals.
* Results can be faked. A forged record passes the checks if it is well formed.
* No ethics board has reviewed this. It is a hobby project for adults.

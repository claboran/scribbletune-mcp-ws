import { CHORD_TYPES } from '../../../scribbletune/chord-names';

export const DOC_OVERVIEW = `# Scribbletune MCP — Overview

This server turns musical ideas into MIDI clips. You call **generate-clip** with
parameters; it returns a \`downloadUrl\` for a \`.mid\` file (valid for \`ttlSeconds\`).
All docs describe **tool parameters**, not the Scribbletune JavaScript API.

## Tools

| Tool | Use for |
|------|---------|
| \`generate-clip\` | Create a clip: a riff/bassline, block chords or an arpeggio |
| \`get-progression\` | Turn Roman numeral degrees (or a random progression) into the \`progression\` value for generate-clip |

## Three ways to say which notes play

| You have | Pass | Needed |
|----------|------|--------|
| A key, want a line from the scale | \`command: "riff"\`, \`root\`, \`mode\` | — |
| A key and Roman numeral degrees | \`command: "chord"\` or \`"arp"\`, \`root\`, \`mode\`, \`progression\` | call get-progression for valid degrees |
| Exact notes or chord names | \`notes\` (any command) | \`root\`/\`mode\`/\`progression\` are **not** needed |

## Rules that cause most failures

1. **One \`x\` per entry.** Each \`x\` (or \`R\`) in \`pattern\` plays the next chord/note. The pattern is **not** repeated:
   - \`command: "chord"\` → one \`x\` per chord (4 chords → at least 4 \`x\`).
   - \`command: "arp"\` → chords × \`arpCount\` \`x\` (4 chords × 4 → 16 \`x\`).
   - Too few \`x\` drops the remaining entries (the response then contains \`warnings\`).
2. **Chord names in \`notes\`** are \`<Root><Type>_<Octave>\`: \`Fmaj7_3\`, \`Gm11_3\`, \`F9th_3\`. See **Chords**.
   A bare \`F9\` is the **note** F in octave 9, not a chord.
3. **\`progression\` takes degrees** (\`"ii V I"\`), never chord names. Chord names go in \`notes\`.
4. **\`arpOrder\` digits** must each be less than \`arpCount\` (default 4 → digits 0–3).
5. **\`amp\` is a MIDI velocity** (0–127, use 70–100), not a 0–1 multiplier.
6. **Fill whole bars** so the clip loops: 16 steps per bar at \`16n\`, 8 at \`8n\`, 4 at \`4n\`. When the hits do not
   fill the last bar, add rests (\`-\`). The server does not do this for you.

## Examples

Bassline from a scale:
\`\`\`json
{ "command": "riff", "root": "F2", "mode": "minor", "pattern": "x-x--x-xx-x--x-x", "subdiv": "16n", "bpm": 124 }
\`\`\`

Four chords from degrees, one per bar:
\`\`\`json
{ "command": "chord", "root": "C3", "mode": "major", "progression": "I V vi IV", "pattern": "x___x___x___x___", "subdiv": "4n", "bpm": 90 }
\`\`\`

Jazz pad from chord names (no root/mode):
\`\`\`json
{ "command": "chord", "notes": "Gm11_3 C9th_3 Fmaj7_3 Bm7b5_3", "pattern": "x___x___x___x___", "subdiv": "4n", "bpm": 84 }
\`\`\`

Arpeggio, 2 chords × 4 notes = 8 hits:
\`\`\`json
{ "command": "arp", "notes": "Am_3 Fmaj7_3", "arpCount": 4, "arpOrder": "0123", "pattern": "xxxxxxxx", "subdiv": "8n", "bpm": 120 }
\`\`\`

Triad arpeggio, 2 chords × 3 notes = 6 hits, rests fill the bar to 16 steps:
\`\`\`json
{ "command": "arp", "notes": "Dm_3 Bbmaj7_3", "arpCount": 3, "arpOrder": "012", "pattern": "x-x-x---x-x-x---", "subdiv": "16n", "bpm": 122 }
\`\`\`

## Docs

| Resource | Contents |
|----------|----------|
| \`scribbletune://docs/clip\` | Every generate-clip parameter and the response |
| \`scribbletune://docs/notes-and-patterns\` | Note names, pattern syntax, counting hits |
| \`scribbletune://docs/chords\` | Chord names for \`notes\` and every valid chord type |
| \`scribbletune://docs/progression\` | get-progression and Roman numeral degrees |
| \`scribbletune://docs/scales\` | Valid \`mode\` values |
| \`scribbletune://docs/genre-scale-guide\` | Genre → mode, bpm, pattern, subdiv |
`;

export const DOC_CLIP = `# generate-clip — Parameters

## Parameters

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| \`command\` | \`"riff"\` \\| \`"chord"\` \\| \`"arp"\` | required | riff = single-note line; chord = block chords; arp = chords played one note at a time |
| \`bpm\` | integer 20–300 | required | Tempo |
| \`pattern\` | string | required | Rhythm, one character per \`subdiv\` step. See **Notes & Patterns** |
| \`subdiv\` | string | \`"8n"\` | Length of one pattern step |
| \`root\` | string | — | Root with octave, e.g. \`"F2"\`. Required unless \`notes\` is given |
| \`mode\` | string | — | Scale name from **Scales**. Required unless \`notes\` is given |
| \`progression\` | string | — | Roman numeral degrees, e.g. \`"ii V I"\`. Required for chord/arp without \`notes\` |
| \`notes\` | string | — | Explicit notes and/or chord names, space-separated. Replaces root/mode/progression |
| \`arpCount\` | integer 2–8 | \`4\` | Notes per chord for arp (above the chord size, notes continue an octave up) |
| \`arpOrder\` | digit string | ascending | Order of the arp notes, e.g. \`"3210"\`. Each digit < \`arpCount\` |
| \`amp\` | 0–127 | \`100\` | Peak velocity. Use 70–100; below 20 is rejected as inaudible |
| \`sizzle\` | \`"sin"\` \\| \`"cos"\` \\| \`"rampUp"\` \\| \`"rampDown"\` | — | Velocity envelope over the clip |
| \`sizzleReps\` | integer | \`1\` | How often the sizzle envelope repeats |
| \`accent\` | string | — | Accent pattern, e.g. \`"x--x"\`: x = accented (\`amp\`), - = \`accentLow\` |
| \`accentLow\` | 0–127 | — | Velocity of non-accented steps. Ignored when \`sizzle\` is set |

## subdiv values

\`"16n"\` \`"8n"\` \`"4n"\` \`"2n"\` \`"1n"\` \`"1m"\` \`"2m"\` \`"3m"\` \`"4m"\`

\`4n\` = quarter note, \`8n\` = eighth, \`16n\` = sixteenth, \`1m\` = one bar (4/4).
Clip length = pattern length × subdiv, e.g. 16 steps of \`16n\` = 1 bar.

## sizzle shapes

\`amp\` is the **ceiling** of the envelope.

| Shape | Velocity curve | Best for |
|-------|----------------|----------|
| \`"sin"\` | near-0 → amp → near-0 | Organic swell; first and last notes nearly silent |
| \`"cos"\` | amp → near-0 → amp | Loud ends, dip in the middle |
| \`"rampUp"\` | near-0 → amp | Builds |
| \`"rampDown"\` | amp → near-0 | Fades |

\`accentLow\` has no effect with \`sizzle\`; use either sizzle or accent.

## Response

| Field | Meaning |
|-------|---------|
| \`downloadUrl\` | Link to the \`.mid\` file for the user |
| \`ttlSeconds\` | How long the link stays valid |
| \`meta.eventCount\` | Number of note events written |
| \`chordNamesRewritten\` | Only if chord names in \`notes\` were respelled, e.g. \`"F9_3 → F9th_3"\` |
| \`warnings\` | Only if something was dropped, e.g. the pattern had too few \`x\` |
`;

export const DOC_NOTES_AND_PATTERNS = `# Notes & Patterns

## Notes

A note is \`<Pitch><Octave>\`: \`C4\`, \`Eb3\`, \`G#5\` (one digit octave; middle C = \`C4\`).
Pitches \`C D E F G A B\`, sharps \`#\`, flats \`b\`. Bass lives in octaves 1–3, pads in 3–4.

## The notes parameter

Space-separated notes and/or chord names. When \`notes\` is set, \`root\`, \`mode\`
and \`progression\` are not needed.

- Melody or bassline: \`"F2 F2 Ab2 C3 Eb3"\` with \`command: "riff"\`
- Chords: \`"Fm7_3 Bbm7_3 Eb9th_3 Abmaj7_3"\` with \`command: "chord"\` (see **Chords** for names)
- Arpeggios: chord names only, with \`command: "arp"\`
- Each entry is one step of the sequence; repeat an entry to play it again.

## Pattern syntax

One character per \`subdiv\` step:

| Char | Meaning |
|------|---------|
| \`x\` | Play the next entry |
| \`-\` | Rest |
| \`_\` | Hold the previous hit for one more step |
| \`R\` | Play a random entry |
| \`[xx]\` | Split one step into equal parts (here two hits) |

Brackets keep the global \`subdiv\` and change the feel inside one step:

| Pattern | Feel |
|---------|------|
| \`x[xx]x[xx]\` | two hits inside every other step (16ths on an \`8n\` grid) |
| \`xx[xxx]\` | triplet in the last step |
| \`x[x-]x[x-]\` | swing: hit, then hit + rest |
| \`x[-x]x[-x]\` | late offbeat inside each step |

Each hit inside brackets counts as one \`x\` for the rules below.

## How many x?

Every \`x\`/\`R\` consumes the next entry. The pattern is played **once and not repeated**.

| Clip | Entries | Hits needed |
|------|---------|-------------|
| \`command: "chord"\`, 4 chords | 4 | ≥ 4 |
| \`command: "arp"\`, 4 chords, \`arpCount\` 4 | 16 | ≥ 16 |
| \`command: "riff"\`, \`notes\` with 8 notes | 8 | ≥ 8 |
| \`command: "riff"\` from \`root\`+\`mode\` | scale notes | any; extra hits continue through the scale |

- Fewer hits than entries: the rest is **dropped** (response contains \`warnings\`).
- More hits than entries: playback wraps around to the first entry.

## Recipes

| Goal | pattern | subdiv |
|------|---------|--------|
| 4 chords, one per bar | \`"x___x___x___x___"\` | \`4n\` |
| 4 chords, one per bar | \`"xxxx"\` | \`1m\` |
| 4 chords, two bars each | \`"x_______x_______x_______x_______"\` | \`4n\` |
| Arp, 4 chords × 4 notes, one chord per bar | \`"xxxxxxxxxxxxxxxx"\` | \`4n\` |
| Triad arp, 2 chords × 3 notes, rests fill the bar | \`"x-x-x---x-x-x---"\` | \`16n\` |
| Arp, 2 chords × 8 notes | 16 × \`x\` | \`8n\` |
| Straight 8ths | \`"xxxxxxxx"\` | \`8n\` |
| Off-beat house bass | \`"-x-x-x-x"\` | \`8n\` |
| Syncopated bass | \`"x-x--x-x"\` | \`16n\` |
| Sparse sub | \`"x---x---"\` | \`8n\` |
`;

export const DOC_SCALES = `# Scales — values for mode

\`mode\` is used with \`root\` (pitch + octave, e.g. \`"G#3"\`). With \`command: "riff"\`
the clip walks through the scale notes; with chord/arp, \`progression\` degrees are
resolved inside this scale.

\`\`\`json
{ "command": "riff", "root": "G#3", "mode": "minor pentatonic", "pattern": "x-x--x-x", "subdiv": "16n", "bpm": 128 }
\`\`\`

get-progression only accepts: \`major\` \`minor\` \`dorian\` \`phrygian\` \`lydian\`
\`mixolydian\` \`locrian\` \`harmonic minor\` \`melodic minor\`. generate-clip accepts all names below.

## All available scale names

The following names are valid. They must be used **exactly** as written:

\`major\` \`minor\` \`ionian\` \`dorian\` \`phrygian\` \`lydian\` \`mixolydian\`
\`aeolian\` \`locrian\`

\`harmonic minor\` \`melodic minor\` \`harmonic major\` \`double harmonic major\`
\`double harmonic lydian\`

\`major pentatonic\` \`minor pentatonic\` \`ionian pentatonic\` \`mixolydian pentatonic\`
\`lydian pentatonic\` \`locrian pentatonic\` \`minor six pentatonic\`
\`flat three pentatonic\` \`flat six pentatonic\` \`whole tone pentatonic\`
\`lydian #5P pentatonic\` \`lydian dominant pentatonic\` \`minor #7M pentatonic\`
\`super locrian pentatonic\`

\`minor hexatonic\` \`augmented\` \`major blues\` \`minor blues\` \`composite blues\`

\`whole tone\` \`diminished\` \`half-whole diminished\`

\`lydian dominant\` \`lydian augmented\` \`lydian minor\` \`lydian #9\` \`lydian diminished\`
\`locrian major\` \`locrian 6\` \`locrian #2\` \`ultralocrian\`
\`dorian b2\` \`dorian #4\` \`phrygian dominant\`
\`mixolydian b6\` \`leading whole tone\` \`altered\`

\`augmented heptatonic\` \`romanian minor\` \`hungarian minor\` \`hungarian major\`
\`oriental\` \`flamenco\` \`persian\` \`balinese\` \`neopolitan major\` \`neopolitan major pentatonic\`
\`enigmatic\` \`major augmented\` \`spanish heptatonic\` \`todi raga\` \`purvi raga\` \`kafi raga\`

\`bebop\` \`bebop minor\` \`bebop major\` \`bebop locrian\` \`minor bebop\`

\`ritusen\` \`egyptian\` \`vietnamese 1\` \`pelog\` \`kumoijoshi\` \`hirajoshi\` \`iwato\`
\`in-sen\` \`malkos raga\` \`scriabin\` \`mystery #1\` \`six tone symmetric\`
\`messiaen's mode #3\` \`messiaen's mode #4\` \`messiaen's mode #5\`
\`messiaen's mode #6\` \`messiaen's mode #7\`
\`prometheus\` \`prometheus neopolitan\` \`piongio\`
\`ichikosucho\` \`minor six diminished\`

Plus 72 Melakarta ragas: \`Kanakangi\` \`Ratnangi\` \`Ganamurti\` \`Vanaspati\`
\`Manavati\` \`Tanarupi\` \`Senavati\` \`Hanumatodi\` \`Dhenuka\` \`Natakapriya\`
\`Kokilapriya\` \`Rupavati\` \`Gayakapriya\` \`Vakulabharanam\` \`Mayamalavagowla\`
\`Chakravakam\` \`Suryakantam\` \`Hatakambari\` \`Jhankaradhwani\` \`Natabhairavi\`
\`Keeravani\` \`Kharaharapriya\` \`Gourimanohari\` \`Varunapriya\` \`Mararanjani\`
\`Charukesi\` \`Sarasangi\` \`Harikambhoji\` \`Dheerasankarabaranam\` \`Naganandini\`
\`Yagapriya\` \`Ragavardhini\` \`Gangeyabhushani\` \`Vagadheeswari\` \`Shulini\`
\`Chalanata\` \`Salagam\` \`Jalarnavam\` \`Jhalavarali\` \`Navaneetam\` \`Pavani\`
\`Raghupriya\` \`Gavambhodi\` \`Bhavapriya\` \`Shubhapantuvarali\` \`Shadvidamargini\`
\`Suvarnangi\` \`Divyamani\` \`Dhavalambari\` \`Namanarayani\` \`Kamavardhini\`
\`Ramapriya\` \`Gamanashrama\` \`Vishwambari\` \`Shamalangi\` \`Shanmukhapriya\`
\`Simhendramadhyamam\` \`Hemavati\` \`Dharmavati\` \`Neetimati\` \`Kantamani\`
\`Rishabhapriya\` \`Latangi\` \`Vachaspati\` \`Mechakalyani\` \`Chitrambari\`
\`Sucharitra\` \`Jyoti swarupini\` \`Dhatuvardani\` \`Nasikabhushini\` \`Kosalam\`
\`Rasikapriya\`
`;

export const DOC_CHORDS = `# Chords — names for the notes parameter

## Format

\`<Root><Type>_<Octave>\`, e.g. \`Fmaj7_3\`, \`Gm11_3\`, \`Bbm9_2\`, \`F#m7b5_3\`.

- Root: \`C\`…\`B\` with optional \`#\` or \`b\` (uppercase).
- Type: one of the valid types listed below, **case-sensitive**.
- \`_<Octave>\` is optional; without it octave 4 is used.

\`\`\`json
{ "command": "chord", "notes": "Gm11_3 C9th_3 Fmaj7_3 Dm9_3", "pattern": "x___x___x___x___", "subdiv": "4n", "bpm": 84 }
\`\`\`

## The "th" rule

Plain extensions are spelled with **th**: \`F7th\`, \`F9th\`, \`F11th\`, \`F13th\`, \`F6th\`.
A bare \`F7\`/\`F9\` is otherwise the **note** F in octave 7/9.

The server respells common forms for you and reports it in \`chordNamesRewritten\`:

| You write | Becomes |
|-----------|---------|
| \`F7_3\` \`F9_3\` \`F11_3\` \`F13_3\` \`F6_3\` | \`F7th_3\` \`F9th_3\` \`F11th_3\` \`F13th_3\` \`F6th_3\` |
| \`Fadd9_3\` | \`FMadd9_3\` |
| \`CM7\` \`CMaj7\` / \`CM9\` / \`CM13\` | \`Cmaj7\` / \`Cmaj9\` / \`Cmaj13\` |
| \`C\` \`C_3\` \`Cmaj\` | \`CM\` \`CM_3\` \`CM\` |
| \`Cmin\` \`Cmin7\` \`C-\` | \`Cm\` \`Cm7\` \`Cm\` |
| \`Csus\` | \`Csus4\` |
| \`C°\` \`C°7\` \`Cø\` \`C+\` | \`Cdim\` \`Cdim7\` \`Cm7b5\` \`Caug\` |

Bare \`F7\`, \`F9\`, \`F6\` (no octave) are read as chords only when the other entries are chords too.
Unknown names fail with the list of valid types.

## Common names

| Sound | Type | Example |
|-------|------|---------|
| major / minor triad | \`M\` \`m\` | \`CM_3\` \`Am_3\` |
| major 7 / minor 7 / dominant 7 | \`maj7\` \`m7\` \`7th\` | \`Fmaj7_3\` \`Dm7_3\` \`G7th_3\` |
| half-diminished / diminished 7 | \`m7b5\` \`dim7\` | \`Bm7b5_3\` \`Bdim7_3\` |
| 9ths | \`maj9\` \`m9\` \`9th\` \`Madd9\` \`madd9\` | \`Fmaj9_3\` \`Am9_3\` \`G9th_3\` \`FMadd9_3\` |
| 11ths / 13ths | \`m11\` \`11th\` \`maj13\` \`m13\` \`13th\` | \`Gm11_3\` \`C13th_3\` |
| sus | \`sus2\` \`sus4\` \`7sus4\` \`9sus4\` | \`Dsus2_3\` \`G7sus4_3\` |
| 6ths | \`6th\` \`m6\` \`6/9\` | \`F6/9_3\` |
| altered | \`7b9\` \`7#9\` \`7#11\` \`7b13\` \`alt7\` | \`G7b9_3\` |

## All valid types (case-sensitive)

${CHORD_TYPES.map((type) => '`' + type + '`').join(' ')}
`;

export const DOC_PROGRESSION = `# Progressions — get-progression and the progression parameter

Use degrees when you think in a key ("ii–V–I in F"); use chord names in \`notes\`
when you know the exact voicings (see **Chords**).

## get-progression

| Param | Description |
|-------|-------------|
| \`root\` | Root with octave, e.g. \`"F3"\` |
| \`mode\` | \`major\` \`minor\` \`dorian\` \`phrygian\` \`lydian\` \`mixolydian\` \`locrian\` \`harmonic minor\` \`melodic minor\` |
| \`degrees\` | Optional, e.g. \`"ii V I"\`. Omit for a random, musically sensible progression |
| \`count\` | Chords in a random progression (2–8, default 4) |

Response: \`progression\` (pass this to generate-clip), \`degrees\`, \`chordNames\`
(for reference, e.g. \`"Gm_3 CM_3 FM_3"\`; also valid in \`notes\`).

## Using it in generate-clip

\`\`\`json
{ "command": "chord", "root": "F3", "mode": "major", "progression": "ii V I", "pattern": "x___x___x_______", "subdiv": "4n", "bpm": 92 }
\`\`\`

\`progression\` accepts \`I\`…\`vii\` with optional \`°\` and \`7\` (uppercase = major, lowercase = minor).

## Degrees by mode

| Mode | Degrees |
|------|---------|
| \`major\` | I ii iii IV V vi vii° |
| \`minor\` | i ii° III iv v VI VII |
| \`dorian\` | i ii III IV v vi° VII |
| \`phrygian\` | i II III iv v° VI vii |
| \`lydian\` | I II iii iv° V vi vii |
| \`mixolydian\` | I ii iii° IV v vi VII |
| \`locrian\` | i° II iii iv V VI vii |
| \`harmonic minor\` | i ii° III iv V VI vii° |
| \`melodic minor\` | i ii III IV V vi° vii° |

## Quirks

- The chord follows the **case you write**, not the key: \`ii\` in A minor gives B minor; write \`ii°\` for B half-diminished.
- \`7\` gives a major 7th on uppercase degrees: \`V7\` in C is \`Gmaj7\`, not the dominant G7.
  For dominant sevenths and other extended chords, pass chord names in \`notes\` instead
  (\`"Dm7_3 G7th_3 Cmaj7_3"\`).
`;

export const DOC_GENRE_SCALE_GUIDE = `# Genre → Scale & Pattern Guide

This guide maps electronic music genres to recommended generate-clip parameters.
Use it to translate user intent into concrete \`mode\`, \`pattern\`, \`subdiv\` and \`bpm\` values.
Patterns below are rhythm cells for riffs; for chord/arp clips the pattern needs
one \`x\` per chord (or chords × arpCount), see **Notes & Patterns**.

## Deep Tech / Minimal Techno

- **Mode:** \`dorian\` (darker groove), \`phrygian\` (tense, hypnotic)
- **BPM:** 126–134
- **Subdiv:** \`16n\` for basslines, \`8n\` for melodic motifs
- **Patterns:** \`"x-x--x-x"\` \`"x--xx--x"\` \`"x-x-x--x"\`
- **Articulation:** \`sizzle: "sin"\` for organic velocity, low \`accentLow\` (30–50)
- **Feel:** Repetitive, hypnotic, sparse. Avoid busy patterns.

## Techno / Industrial

- **Mode:** \`phrygian\` \`locrian\` \`harmonic minor\`
- **BPM:** 130–145
- **Subdiv:** \`16n\`
- **Patterns:** \`"x-xx-x-x"\` \`"xx-x-xx-"\`
- **Articulation:** Hard velocities, no sizzle or \`sizzle: "rampUp"\`

## House / Deep House

- **Mode:** \`minor\` \`dorian\` \`mixolydian\`
- **BPM:** 120–128
- **Subdiv:** \`8n\`
- **Patterns:** \`"x-x-x-x-"\` (straight eighths for bass), \`"x--x-x--"\` (syncopated)
- **Articulation:** \`sizzle: "sin"\`, moderate \`amp\` (80–100)

## Ambient / Downtempo

- **Mode:** \`lydian\` (dreamy, floating) \`whole tone\` (ethereal, unresolved)
- **BPM:** 60–90
- **Subdiv:** \`2n\` or \`1m\`
- **Patterns:** \`"x___"\` \`"x_______"\` (long sustains)
- **Articulation:** \`sizzle: "sin"\` with high \`sizzleReps\`, soft \`amp\` (50–70)

## Drum & Bass / Liquid DnB

- **Mode:** \`minor\` \`harmonic minor\`
- **BPM:** 170–180
- **Subdiv:** \`16n\`
- **Patterns:** \`"x-xx--x-"\` \`"x--x-x--"\`
- **Articulation:** Punchy, hard hits, \`accentLow\` very low (20–30)

## Lo-fi Hip Hop

- **Mode:** \`minor pentatonic\` \`dorian\`
- **BPM:** 70–90
- **Subdiv:** \`8n\`
- **Patterns:** \`"x-x--x-x"\` with some \`R\` for variation
- **Articulation:** \`sizzle: "cos"\`, low \`amp\` (60–80), imperfect feel

## Jazz / Neo-soul

Use chord names in \`notes\` for extended chords, e.g. \`"Gm11_3 C9th_3 Fmaj7_3 Dm9_3"\` (see **Chords**).

- **Mode:** \`dorian\` \`mixolydian\` \`bebop\` \`bebop minor\`
- **BPM:** 80–120
- **Subdiv:** \`8n\` \`4n\`
- **Patterns:** Varied, syncopated; use \`accent\` heavily
- **Articulation:** \`accent: "x--x"\`, wide velocity range

## Bassline guidance

Basslines use \`command: "riff"\` with \`root\` + \`mode\` — no progression tool needed.

| Genre | Root area | Pattern example | Subdiv |
|-------|-----------|-----------------|--------|
| Deep Tech | Octave 2–3 | \`"x-x--x-x"\` | \`16n\` |
| House | Octave 2–3 | \`"x-x-x-x-"\` | \`8n\` |
| DnB | Octave 2 | \`"x-xx--x-"\` | \`16n\` |
| Lo-fi | Octave 3 | \`"x-x--x--"\` | \`8n\` |

## Sub bass vs top bass (overlay approach)

To layer sub + top bass (e.g. Deep Tech):
1. Call \`generate-clip\` with root at octave **2** (sub), pattern sparse: \`"x---x---"\`
2. Call \`generate-clip\` again with root at octave **3** (top), pattern active: \`"x-x--x-x"\`
Import both MIDI clips into separate DAW tracks and layer.
`;

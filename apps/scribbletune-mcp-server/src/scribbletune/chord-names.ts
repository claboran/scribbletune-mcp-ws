import { chords as scribbletuneChordTypes } from 'scribbletune';

/** Every chord type scribbletune can render, e.g. "M", "m7", "maj9", "9th". */
export const CHORD_TYPES: readonly string[] = scribbletuneChordTypes();
const CHORD_TYPE_SET = new Set(CHORD_TYPES);

/**
 * Common spellings agents (and musicians) write, mapped to scribbletune's
 * names. scribbletune spells plain extensions with "th" ("F9th"), because a
 * bare "F9" already means the note F in octave 9.
 */
const TYPE_ALIASES: Record<string, string> = {
  '': 'M',
  maj: 'M',
  min: 'm',
  '-': 'm',
  '6': '6th',
  '7': '7th',
  '9': '9th',
  '11': '11th',
  '13': '13th',
  dom7: '7th',
  M7: 'maj7',
  Maj7: 'maj7',
  M9: 'maj9',
  Maj9: 'maj9',
  M13: 'maj13',
  Maj13: 'maj13',
  min7: 'm7',
  min9: 'm9',
  min11: 'm11',
  add9: 'Madd9',
  sus: 'sus4',
  '+': 'aug',
  '°': 'dim',
  o: 'dim',
  '°7': 'dim7',
  o7: 'dim7',
  ø: 'm7b5',
  ø7: 'm7b5',
};

/** scribbletune's own note test: pitch, optional accidental, one-digit octave. */
const NOTE = /^[A-Ga-g](?:#|b)?\d$/;
const CHORD = /^([A-G](?:#|b)?)(.*?)(?:_(\d))?$/;
/** Bare names that are notes to scribbletune but usually meant as chords. */
const AMBIGUOUS = /^[A-G](?:#|b)?[679]$/;

export interface NormalizedNotes {
  tokens: string[];
  /** Number of tokens that are chords (the rest are single notes). */
  chordCount: number;
  /** Rewrites applied, e.g. "F9_3 → F9th_3", to report back to the caller. */
  rewrites: string[];
}

function resolveChord(token: string): string | undefined {
  const match = CHORD.exec(token);
  if (!match) return undefined;
  let [, root, type] = match;
  const octave = match[3];
  type = TYPE_ALIASES[type] ?? type;
  if (!CHORD_TYPE_SET.has(type) && root.endsWith('b') && CHORD_TYPE_SET.has(`b${type}`)) {
    // "Cb9sus" is C + b9sus, not Cb + 9sus
    root = root[0];
    type = `b${type}`;
  }
  if (!CHORD_TYPE_SET.has(type)) return undefined;
  return `${root}${type}${octave ? `_${octave}` : ''}`;
}

/**
 * Normalize a space-separated `notes` value into tokens scribbletune accepts:
 * single notes stay as they are, chord names are rewritten to scribbletune's
 * spelling (F9_3 → F9th_3, Fadd9_3 → FMadd9_3, CM7 → Cmaj7, F_3 → FM_3).
 * Throws with the list of valid chord types if a token can't be resolved.
 */
export function normalizeNotes(notes: string): NormalizedNotes {
  const raw = notes.trim().split(/\s+/);

  // A bare "F7" is a note to scribbletune. Read it as a chord only when the
  // other tokens are chords, i.e. the caller is clearly writing chord names.
  const hasChordContext = raw.some((t) => !NOTE.test(t) && resolveChord(t));

  const tokens: string[] = [];
  const rewrites: string[] = [];
  const invalid: string[] = [];
  let chordCount = 0;

  for (const token of raw) {
    if (NOTE.test(token) && !(hasChordContext && AMBIGUOUS.test(token))) {
      tokens.push(token);
      continue;
    }
    const chord = resolveChord(token);
    if (!chord) {
      invalid.push(token);
      continue;
    }
    if (chord !== token) rewrites.push(`${token} → ${chord}`);
    tokens.push(chord);
    chordCount++;
  }

  if (invalid.length > 0) {
    throw new Error(
      `Not a valid note or chord name: ${invalid.join(' ')}. ` +
        `Notes are <Pitch><Octave> (e.g. "C4", "Eb3"); chords are <Root><Type>_<Octave> (e.g. "Fmaj7_3", "Gm11_3", "F9th_3", "FMadd9_3"). ` +
        `Valid chord types: ${CHORD_TYPES.join(' ')}`,
    );
  }

  return { tokens, chordCount, rewrites };
}

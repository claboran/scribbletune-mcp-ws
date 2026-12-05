import { clip } from 'scribbletune';
import { CHORD_TYPES, normalizeNotes } from './chord-names';

const tokens = (notes: string) => normalizeNotes(notes).tokens;

describe('normalizeNotes', () => {
  it('leaves single notes and valid chord names untouched', () => {
    const result = normalizeNotes('C4 Eb3 Gm11_3 Fmaj7_3 F7b9_3 F7sus4_3 Bm7b5_3 Cm9');
    expect(result.tokens).toEqual(['C4', 'Eb3', 'Gm11_3', 'Fmaj7_3', 'F7b9_3', 'F7sus4_3', 'Bm7b5_3', 'Cm9']);
    expect(result.rewrites).toEqual([]);
    expect(result.chordCount).toBe(6);
  });

  it.each([
    ['F6_3', 'F6th_3'],
    ['F7_3', 'F7th_3'],
    ['F9_3', 'F9th_3'],
    ['F11_3', 'F11th_3'],
    ['F13_3', 'F13th_3'],
    ['F11', 'F11th'],
    ['Fadd9_3', 'FMadd9_3'],
    ['CM7', 'Cmaj7'],
    ['CMaj7_3', 'Cmaj7_3'],
    ['CM9', 'Cmaj9'],
    ['F_3', 'FM_3'],
    ['Bb', 'BbM'],
    ['Cmin7_3', 'Cm7_3'],
    ['Csus_3', 'Csus4_3'],
    ['C°', 'Cdim'],
    ['C°7_3', 'Cdim7_3'],
    ['Cø_3', 'Cm7b5_3'],
    ['C+', 'Caug'],
  ])('rewrites %s to %s', (input, expected) => {
    const result = normalizeNotes(input);
    expect(result.tokens).toEqual([expected]);
    expect(result.rewrites).toEqual([`${input} → ${expected}`]);
  });

  it('keeps b9sus chords whose root is not flat', () => {
    expect(tokens('Cb9sus_3')).toEqual(['Cb9sus_3']);
  });

  it('reads bare F7/F9 as notes on their own (scribbletune semantics)', () => {
    expect(normalizeNotes('F9').chordCount).toBe(0);
    expect(tokens('C4 F7')).toEqual(['C4', 'F7']);
  });

  it('reads bare F7/F9 as chords when the other entries are chords', () => {
    expect(tokens('Gm7_3 C9 Fmaj7_3')).toEqual(['Gm7_3', 'C9th', 'Fmaj7_3']);
  });

  it('rejects unknown names and lists the valid chord types', () => {
    expect(() => normalizeNotes('Fmaj7_3 Fblah_3 H7')).toThrow(/Not a valid note or chord name: Fblah_3 H7\..*Valid chord types: .*Madd9/);
  });

  it('only produces names scribbletune can render', () => {
    const { tokens: all } = normalizeNotes('F6_3 F7_3 F9_3 F11_3 F13_3 Fadd9_3 CM7 F_3 Csus C° Cø C+');
    for (const name of all) {
      expect(() => clip({ notes: [name], pattern: 'x' })).not.toThrow();
    }
  });

  it('exposes scribbletune’s chord type list', () => {
    expect(CHORD_TYPES).toContain('9th');
    expect(CHORD_TYPES.length).toBeGreaterThan(100);
  });
});

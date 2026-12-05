import { z } from 'zod';

export const ClipSchema = z
  .object({
    command: z
      .enum(['riff', 'chord', 'arp'])
      .describe(
        'riff=melodic line / bassline from scale; chord=block chord progression; arp=arpeggiated chords',
      ),

    // --- notes override ---
    notes: z
      .string()
      .optional()
      .describe(
        'Explicit notes or chord names, space-separated; bypasses root/mode/progression (root and mode are not needed). ' +
        'Notes: <Pitch><Octave>, e.g. "C4 Eb4 G4". ' +
        'Chords: <Root><Type>_<Octave>, e.g. "Fmaj7_3 Gm11_3 F9th_3 Bm7b5_3"; without _<Octave> octave 4 is used. ' +
        'Common spellings are accepted and rewritten (F9_3→F9th_3, Fadd9_3→FMadd9_3, CM7→Cmaj7, F_3→FM_3). ' +
        'Each entry needs one x in pattern. With command=arp, every entry must be a chord and is arpeggiated. ' +
        'Chord types: scribbletune://docs/chords.',
      ),

    // --- scale-based resolution (required when notes is absent) ---
    root: z
      .string()
      .optional()
      .describe('Root note with octave, e.g. "G#3". Required unless notes is provided.'),
    mode: z
      .string()
      .optional()
      .describe(
        'Scale name exactly as listed in scribbletune://docs/scales, e.g. "minor", "dorian", "phrygian". ' +
        'Required unless notes is provided.',
      ),

    pattern: z
      .string()
      .describe(
        'Rhythm pattern: x=hit, -=rest, _=sustain previous hit, R=random note. One character per subdiv step. ' +
        'Each x plays the next entry and the pattern is NOT repeated: it needs one x per chord (command=chord) ' +
        'and chords × arpCount x for command=arp, or entries are dropped. E.g. 4 chords at subdiv 4n, one per bar: "x___x___x___x___".',
      ),
    subdiv: z
      .string()
      .default('8n')
      .describe('Note duration per step: "16n" "8n" "4n" "2n" "1n" "1m"'),
    progression: z
      .string()
      .optional()
      .describe(
        'Required for command=chord or command=arp (when not using notes override). ' +
        'Must be Roman numeral scale degrees, e.g. "I IV V ii" (major) or "i VI III VII" (minor). ' +
        'Use the get-progression tool to discover valid degrees for a given root+mode. ' +
        'Do NOT pass raw chord names ("CM FM GM") — they are not accepted here.',
      ),
    bpm: z.number().int().min(20).max(300).describe('Tempo in BPM'),
    amp: z
      .number()
      .min(0)
      .max(127)
      .optional()
      .describe(
        'Peak MIDI velocity (0–127). This is the CEILING of the sizzle envelope, not a volume multiplier. ' +
        'Typical useful range: 70–100. Values below 20 will produce near-silent or inaudible output. ' +
        'Default is 100 when omitted.',
      ),
    sizzle: z
      .enum(['sin', 'cos', 'rampUp', 'rampDown'])
      .optional()
      .describe(
        'Velocity envelope shape applied across all pattern steps. ' +
        '"sin" — rises from near-0 to amp then back to near-0 (first and last notes nearly silent). ' +
        '"cos" — starts at amp, dips to near-0 at midpoint, returns to amp. ' +
        '"rampUp" — builds steadily from near-0 to amp (good for energy build-ups). ' +
        '"rampDown" — fades from amp to near-0. ' +
        'accentLow has NO effect when sizzle is active — it only works with the accent pattern.',
      ),
    sizzleReps: z.number().int().positive().optional().describe('How many times the sizzle envelope repeats across the pattern. Default 1.'),
    accent: z.string().optional().describe('Accent pattern, e.g. "x--x" — marks strong beats with x. Works together with accentLow.'),
    accentLow: z
      .number()
      .int()
      .min(0)
      .max(127)
      .optional()
      .describe(
        'Velocity for non-accented steps when using the accent pattern (0–127). ' +
        'Has NO effect when sizzle is active — ignored unless accent is also provided.',
      ),
    arpCount: z
      .number()
      .int()
      .min(2)
      .max(8)
      .optional()
      .describe('Notes per chord for arp command (default 4)'),
    arpOrder: z
      .string()
      .regex(/^\d+$/, 'arpOrder must contain digits only, e.g. "0123"')
      .optional()
      .describe(
        'Arp note order as digit string; each digit must be less than arpCount. ' +
          'Default ascending ("0123" for arpCount 4); "3210" descending, "0213" broken.',
      ),
  })
  .superRefine((data, ctx) => {
    if (!data.notes && (!data.root || !data.mode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either "notes" or both "root" and "mode" must be provided.',
        path: ['notes'],
      });
    }

    const arpCount = data.arpCount ?? 4;
    if (data.arpOrder && [...data.arpOrder].some((d) => Number(d) >= arpCount)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `arpOrder "${data.arpOrder}" uses digits ≥ arpCount (${arpCount}); each digit must be 0–${arpCount - 1}.`,
        path: ['arpOrder'],
      });
    }

    if (data.amp !== undefined && data.amp < 20) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          `amp=${data.amp} is not a 0-1 multiplier — it is a MIDI velocity in the range 0-127. ` +
          `Values below 20 will produce a near-silent or completely inaudible clip. Use amp between 70 and 100 for normal playback.`,
        path: ['amp'],
      });
    }
  });

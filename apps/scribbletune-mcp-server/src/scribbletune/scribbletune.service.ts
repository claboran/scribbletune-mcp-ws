import { Injectable, Logger } from '@nestjs/common';
import { arp, clip, getChordsByProgression, midi, progression, scale } from 'scribbletune';
import type { ClipParams as ScribbletunClipParams } from 'scribbletune';
import type { ClipParams } from './scribbletune.types';
import { normalizeNotes } from './chord-names';

@Injectable()
export class ScribbletunService {
  readonly #logger = new Logger(ScribbletunService.name);

  generateBuffer(params: ClipParams): {
    buffer: Buffer;
    eventCount: number;
    warnings: string[];
    rewrites: string[];
  } {
    const { notes, stepsNeeded, unit, rewrites } = this.resolveNotes(params);
    const clipParams: ScribbletunClipParams = {
      notes,
      pattern: params.pattern,
      subdiv: params.subdiv ?? '8n',
      sizzle: params.sizzle,
      sizzleReps: params.sizzleReps,
      amp: params.amp,
      accent: params.accent,
      accentLow: params.accentLow,
    };
    const noteEvents = clip(clipParams);

    // midi(notes, null, bpm) returns binary string when fileName is null
    const bytes = midi(noteEvents, null, params.bpm) as string;
    const buffer = Buffer.from(bytes, 'binary');

    const warnings: string[] = [];
    // scribbletune's clip() does not repeat the pattern: every x (or R) plays
    // the next entry, and entries without a hit are silently dropped.
    const hits = (params.pattern.match(/[xR]/g) ?? []).length;
    if (stepsNeeded !== undefined && hits < stepsNeeded) {
      warnings.push(
        `pattern has ${hits} hit(s) (x/R) but the clip has ${stepsNeeded} ${unit}; ` +
          `only the first ${hits} were played. Use a pattern with at least ${stepsNeeded} hits.`,
      );
    }

    this.#logger.debug(`Generated ${noteEvents.length} events, ${buffer.length} bytes`);
    return { buffer, eventCount: noteEvents.length, warnings, rewrites };
  }

  resolveProgression(root: string, mode: string, degrees?: string, count = 4): {
    degrees: string[];
    chordNames: string;
  } {
    let resolvedDegrees: string[];

    if (degrees) {
      resolvedDegrees = degrees.trim().split(/\s+/);
    } else {
      const scaleType = mode === 'minor' || mode === 'aeolian' ? 'm' : 'M';
      resolvedDegrees = progression(scaleType, count);
    }

    const chordNames = getChordsByProgression(`${root} ${mode}`, resolvedDegrees.join(' '));
    return { degrees: resolvedDegrees, chordNames };
  }

  private resolveNotes(params: ClipParams): {
    notes: string | string[];
    /** Hits the pattern needs to play every entry; undefined for scale riffs. */
    stepsNeeded?: number;
    unit?: string;
    rewrites: string[];
  } {
    const { command } = params;

    if (params.notes) {
      const { tokens, chordCount, rewrites } = normalizeNotes(params.notes);
      if (command === 'arp') {
        if (chordCount !== tokens.length) {
          throw new Error(
            'command="arp" with "notes" needs chord names only (e.g. "Fmaj7_3 Gm11_3"), not single notes. ' +
              'For a single-note line use command="riff".',
          );
        }
        const notes = this.arpeggiate(tokens.join(' '), params);
        return { notes, stepsNeeded: notes.length, unit: 'arp notes', rewrites };
      }
      return {
        notes: tokens,
        stepsNeeded: tokens.length,
        unit: chordCount > 0 ? 'chords/notes' : 'notes',
        rewrites,
      };
    }

    const { root, mode, progression: prog } = params;

    if (!root || !mode) {
      throw new Error('"root" and "mode" are required when "notes" is not provided.');
    }

    if (command === 'riff') {
      return { notes: scale(`${root} ${mode}`), rewrites: [] };
    }

    if (!prog) {
      throw new Error(`"progression" is required for command="${command}"`);
    }

    // Forms scribbletune can both resolve and render ("III+" resolves to an
    // augmented chord name that clip() rejects, so it is not accepted).
    const romanDegree = /^(i|ii|iii|iv|v|vi|vii)°?7?$/i;
    const invalid = prog.trim().split(/\s+/).filter((d) => !romanDegree.test(d));
    if (invalid.length > 0) {
      throw new Error(
        `"progression" must be Roman numeral scale degrees such as "I IV V ii" or "i iv v", ` +
          `not chord names. Invalid: ${invalid.join(' ')}. ` +
          `Use the "progression" value returned by get-progression, ` +
          `or pass chord names in "notes" instead.`,
      );
    }

    const chords = getChordsByProgression(`${root} ${mode}`, prog);

    if (command === 'arp') {
      const notes = this.arpeggiate(chords, params);
      return { notes, stepsNeeded: notes.length, unit: 'arp notes', rewrites: [] };
    }

    return { notes: chords, stepsNeeded: chords.split(' ').length, unit: 'chords', rewrites: [] };
  }

  private arpeggiate(chords: string, params: ClipParams): string[] {
    // scribbletune treats an explicit `order: undefined` as set and fails with
    // "Cannot decode chord"; leaving it out gives ascending order ("0123").
    return arp({
      chords,
      count: params.arpCount ?? 4,
      ...(params.arpOrder ? { order: params.arpOrder } : {}),
    });
  }
}

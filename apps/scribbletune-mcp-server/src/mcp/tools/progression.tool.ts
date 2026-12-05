import { UseFilters } from '@nestjs/common';
import { Payload } from '@nestjs/microservices';
import { McpController, McpExceptionFilter, Tool } from '@rekog/mcp-nest';
import { z } from 'zod';
import { ScribbletunService } from '../../scribbletune/scribbletune.service';

const ProgressionSchema = z.object({
  root: z.string().describe('Root note with octave, e.g. "C4", "G#3"'),
  mode: z
    .enum([
      'major', 'minor', 'dorian', 'phrygian', 'lydian',
      'mixolydian', 'locrian', 'harmonic minor', 'melodic minor',
    ])
    .describe('Scale/mode to derive chords from'),
  degrees: z
    .string()
    .optional()
    .describe(
      'Space-separated chord degrees, e.g. "I IV V ii". If omitted a musically sensible random progression is generated.',
    ),
  count: z
    .number()
    .int()
    .min(2)
    .max(8)
    .default(4)
    .describe('Number of chords when generating randomly'),
});

@McpController()
@UseFilters(McpExceptionFilter)
export class ProgressionTool {
  constructor(private readonly scribbletun: ScribbletunService) {}

  @Tool({
    name: 'get-progression',
    description:
      'Resolve chord scale degrees to actual chord names for a given root and mode. ' +
      'Only useful before generate-clip with command=chord or command=arp. ' +
      'Not needed for basslines or melodic riffs (command=riff).',
    parameters: ProgressionSchema,
  })
  getProgression(@Payload() params: z.infer<typeof ProgressionSchema>) {
    const { degrees, chordNames } = this.scribbletun.resolveProgression(
      params.root,
      params.mode,
      params.degrees,
      params.count,
    );

    return {
      degrees,
      progression: degrees.join(' '),
      chordNames,
      hint:
        'Pass "progression" (the Roman numeral degrees) as the "progression" parameter of ' +
        'generate-clip with command=chord or command=arp, together with root and mode. ' +
        'Alternatively pass chordNames (edited if you like, e.g. to add extensions) as "notes" instead. ' +
        'Never put chord names in "progression".',
    };
  }
}

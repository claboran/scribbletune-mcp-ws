import { z } from 'zod';

// Rendered into OpenAPI by @nestjs/swagger 12's Standard Schema support
// (`@ApiResponse({ standardSchema })`); the `id` keeps the component name
// stable for the generated client in scribbletune-mcp-server.
export const SaveClipResponseSchema = z
  .object({
    key: z.string().describe('Unique clip key, e.g. clips:<uuid>'),
    downloadUrl: z.url().describe('Full URL to download the MIDI file'),
    ttlSeconds: z
      .number()
      .int()
      .min(1)
      .describe('Seconds until the clip expires'),
  })
  .meta({ id: 'SaveClipResponseDto' });

export type SaveClipResponseDto = z.infer<typeof SaveClipResponseSchema>;

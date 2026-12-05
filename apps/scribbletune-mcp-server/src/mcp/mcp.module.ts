import { Module } from '@nestjs/common';
import { McpStrategy, StreamableHttpTransport } from '@rekog/mcp-nest';
import { ScribbletunModule } from '../scribbletune/scribbletune.module';
import { MidiStoreModule } from '../midi-store/midi-store.module';
import { ScribbletunDocsResource } from './resources/scribbletune-docs.resource';
import { ClipGeneratorTool } from './tools/clip-generator.tool';
import { ProgressionTool } from './tools/progression.tool';

/**
 * MCP runs as a NestJS microservice transport strategy (@rekog/mcp-nest 2.x).
 * The strategy is the whole MCP configuration; main.ts connects it to the app.
 *
 * Streamable HTTP defaults to stateless + JSON responses, and the endpoint
 * serves both the 2025-era protocol and the stateless 2026-07-28 revision.
 */
export const mcpStrategy = new McpStrategy({
  name: 'scribbletune-mcp-server',
  version: '1.0.0',
  instructions:
    'Generates MIDI clips with Scribbletune. Read scribbletune://docs/overview ' +
    '(and scribbletune://docs/genre-scale-guide for genre requests) before calling ' +
    'generate-clip. For chord/arp clips, call get-progression first.',
  transports: [new StreamableHttpTransport({ endpoint: '/mcp' })],
});

@Module({
  imports: [ScribbletunModule, MidiStoreModule],
  controllers: [ScribbletunDocsResource, ClipGeneratorTool, ProgressionTool],
})
export class ScribbletuneMcpModule {}

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { MidiStoreClient } from '../midi-store/midi-store.client';
import { mcpStrategy, ScribbletuneMcpModule } from './mcp.module';

/**
 * Protocol-level tests: boots the real MCP module (with the real McpStrategy
 * configuration from mcp.module.ts) over Streamable HTTP and talks JSON-RPC to
 * it. Only the midi-store HTTP client is faked, so no Valkey/store is needed.
 */
describe('MCP server (Streamable HTTP)', () => {
  let app: INestApplication;
  let url: string;
  const savedBuffers: Buffer[] = [];

  const midiStoreFake: Pick<MidiStoreClient, 'saveClip'> = {
    saveClip: async (buffer: Buffer) => {
      savedBuffers.push(buffer);
      return {
        key: 'clips:test-id',
        downloadUrl: 'http://store.test/clips/test-id',
        ttlSeconds: 3600,
      };
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ScribbletuneMcpModule],
    })
      .overrideProvider(MidiStoreClient)
      .useValue(midiStoreFake)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    mcpStrategy.setHttpAdapter(app.getHttpAdapter());
    app.connectMicroservice({ strategy: mcpStrategy });
    await app.startAllMicroservices();
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}/mcp`;
  });

  afterAll(async () => {
    await app?.close();
  });

  let nextId = 1;
  async function rpc(method: string, params?: Record<string, unknown>) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-06-18',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { result?: any; error?: any };
  }

  async function callTool(name: string, args: Record<string, unknown>) {
    const { result } = await rpc('tools/call', { name, arguments: args });
    return result as {
      content: { type: string; text: string }[];
      isError?: boolean;
    };
  }

  it('initializes with server info and agent instructions', async () => {
    const { result } = await rpc('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'jest', version: '0' },
    });
    expect(result.serverInfo.name).toBe('scribbletune-mcp-server');
    expect(result.capabilities.tools).toBeDefined();
    expect(result.capabilities.resources).toBeDefined();
    expect(result.instructions).toContain('scribbletune://docs/overview');
  });

  it('lists both tools with their input schemas', async () => {
    const { result } = await rpc('tools/list');
    const names = result.tools.map((t: { name: string }) => t.name).sort();
    expect(names).toEqual(['generate-clip', 'get-progression']);
    const clip = result.tools.find(
      (t: { name: string }) => t.name === 'generate-clip',
    );
    expect(clip.inputSchema.required).toEqual(
      expect.arrayContaining(['command', 'pattern', 'bpm']),
    );
  });

  it('lists and reads the seven doc resources as markdown', async () => {
    const { result } = await rpc('resources/list');
    expect(result.resources).toHaveLength(7);

    const read = await rpc('resources/read', {
      uri: 'scribbletune://docs/clip',
    });
    const [doc] = read.result.contents;
    expect(doc.mimeType).toBe('text/markdown');
    // Pipes inside table cells must stay escaped or the markdown table breaks.
    expect(doc.text).toContain('string \\| string[]');
  });

  it('resolves a progression, applying the schema default for count', async () => {
    const result = await callTool('get-progression', {
      root: 'C4',
      mode: 'major',
    });
    const body = JSON.parse(result.content[0].text);
    expect(body.degrees).toHaveLength(4);
  });

  it('generates a clip and stores the MIDI buffer', async () => {
    savedBuffers.length = 0;
    const result = await callTool('generate-clip', {
      command: 'riff',
      root: 'G#2',
      mode: 'minor',
      pattern: 'x-x-x--x',
      subdiv: '16n',
      bpm: 131,
    });
    expect(result.isError).toBeFalsy();
    const body = JSON.parse(result.content[0].text);
    expect(body.downloadUrl).toBe('http://store.test/clips/test-id');
    expect(body.meta).toMatchObject({ command: 'riff', bpm: 131 });
    expect(savedBuffers).toHaveLength(1);
    expect(savedBuffers[0].subarray(0, 4).toString('ascii')).toBe('MThd');
  });

  it('feeds get-progression degrees straight into generate-clip', async () => {
    const prog = await callTool('get-progression', {
      root: 'A3',
      mode: 'minor',
      degrees: 'i iv v',
    });
    const { progression } = JSON.parse(prog.content[0].text);
    const result = await callTool('generate-clip', {
      command: 'chord',
      root: 'A3',
      mode: 'minor',
      pattern: 'xxx',
      bpm: 120,
      progression,
    });
    expect(result.isError).toBeFalsy();
  });

  it('returns descriptive service errors to the agent instead of masking them', async () => {
    const result = await callTool('generate-clip', {
      command: 'chord',
      root: 'C4',
      mode: 'major',
      pattern: 'xxxx',
      bpm: 120,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('"progression" is required');
  });

  it('rejects invalid arguments with the validation details', async () => {
    const result = await callTool('generate-clip', {
      command: 'nope',
      pattern: 'x',
      bpm: 5,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/command/);
    expect(result.content[0].text).toMatch(/bpm/);
  });
});
